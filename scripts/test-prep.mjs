import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";
const require = createRequire(import.meta.url);
const dir = await mkdtemp(join(tmpdir(), "signal-prep-"));
after(() => rm(dir, { recursive: true, force: true }));
for (const name of ["plan", "generate", "read", "session"]) {
  const source = await readFile("lib/prep/" + name + ".ts", "utf8");
  const js = ts.transpileModule(source, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
    },
  }).outputText;
  await writeFile(
    join(dir, name + ".js"),
    js.replaceAll('"zod"', JSON.stringify(require.resolve("zod"))),
  );
}
const { localDrills, planSchema, schedule } = require(join(dir, "plan.js"));
const { generate } = require(join(dir, "generate.js"));
const { readGuide } = require(join(dir, "read.js"));
const { savePlan, loadPlan } = require(join(dir, "session.js"));
const guide =
  "No live coding. Review system design and caching. Prepare a story about conflict.";
const drills = localDrills(guide);
test("the guide drives format, evidence and explicit exclusions", () => {
  assert.deepEqual(
    new Set(drills.map((d) => d.format)),
    new Set(["system-design", "behavioral"]),
  );
  assert.ok(drills.every((d) => guide.includes(d.evidence)));
  planSchema.parse({ drills });
  assert.throws(() => localDrills("No coding."));
  const question = "How would you design a cache for search results?";
  const [first] = localDrills(question);
  assert.equal(first.question, question);
  assert.equal(first.format, "system-design");
});
test("each day fits the budget, including short schedules and spaced reviews", () => {
  for (let days = 1; days <= 14; days++)
    for (const minutes of [15, 30, 45, 60, 90]) {
      const agenda = schedule(drills, days, minutes);
      assert.equal(agenda.length, days);
      agenda.forEach((group) =>
        assert.equal(
          group.reduce((n, s) => n + s.minutes, 0),
          minutes,
        ),
      );
      agenda.flat().forEach((slot, i) => {
        assert.equal(slot.id, String(i));
        assert.ok(drills[slot.index]);
        assert.ok(slot.minutes >= 15);
        if (slot.review) assert.notEqual(slot.task, drills[slot.index].task);
      });
    }
});
test("AI results must contain actual excerpts and valid fields", async () => {
  const call = (drill) =>
    generate(
      { guide, days: 3, minutes: 30 },
      "test-key",
      new AbortController().signal,
      async (url, opts) => {
        const body = JSON.parse(opts.body);
        assert.equal(body.store, false);
        assert.equal(JSON.parse(body.input).guide, guide);
        assert.equal(body.text.format.strict, true);
        return Response.json({
          output: [
            {
              type: "message",
              content: [
                {
                  type: "output_text",
                  text: JSON.stringify({ drills: [drill] }),
                },
              ],
            },
          ],
        });
      },
    );
  assert.deepEqual(await call(drills[0]), { drills: [drills[0]] });
  await assert.rejects(
    call({ ...drills[0], evidence: "Made up requirement" }),
    /Unverified/,
  );
  await assert.rejects(call({ ...drills[0], question: "" }));
});
test("text import rejects unsupported, empty and oversized inputs", async () => {
  assert.equal(await readGuide(new File([guide], "guide.TXT")), guide);
  for (const f of [
    new File([guide], "guide.exe"),
    new File([" "], "empty.txt"),
    new File(["x".repeat(40001)], "large.md"),
  ])
    await assert.rejects(readGuide(f));
});
test("plans and progress survive a tab reload and can be cleared", () => {
  const data = new Map();
  globalThis.sessionStorage = {
    getItem: (k) => data.get(k),
    setItem: (k, v) => data.set(k, v),
    removeItem: (k) => data.delete(k),
  };
  const plan = { guide, drills, days: 3, minutes: 30, done: ["0"], ai: false };
  assert.equal(savePlan(plan), true);
  assert.deepEqual(loadPlan(), plan);
  savePlan(null);
  assert.equal(loadPlan(), null);
  delete globalThis.sessionStorage;
  assert.equal(savePlan(plan), false);
});

test("mixed guides prioritize required work and avoid generic coding duplicates", () => {
  const items = localDrills(
    "Coding round. Focus on BFS graphs. No system design or behavioral. Main focus: debugging a broken LRU cache. Presentation for the VP. SQL joins, aggregation and window functions.",
  );
  assert.deepEqual(
    items.map((d) => d.format),
    ["debugging", "technical", "workshop", "sql"],
  );
  assert.equal(items[1].title, "Graph traversal");
  const unfamiliar = localDrills(
    "Round 1: Negotiate a freight contract. Round 2: Behavioral interview.\nPlease arrive 15 minutes early.",
  );
  assert.deepEqual(
    unfamiliar.map((d) => d.format),
    ["workshop", "behavioral"],
  );
  assert.match(unfamiliar[0].question, /freight contract/);
});
test("SQL fixtures and routing agree across distinct guide requirements", async () => {
  const { build } = await import("esbuild");
  const { outputFiles } = await build({
    stdin: {
      contents:
        'export * from "./lib/prep/routes";export * from "./lib/prep/sql"',
      resolveDir: process.cwd(),
    },
    bundle: true,
    platform: "node",
    format: "esm",
    write: false,
  });
  const { buildRoutes, sqlCases, seed } = await import(
    "data:text/javascript;base64," +
      Buffer.from(outputFiles[0].contents).toString("base64")
  );
  const items = buildRoutes(
    localDrills(
      "SQL joins, aggregation and window functions. Debugging. Graph traversal.",
    ),
    false,
    false,
  );
  assert.equal(items.length, 5);
  assert.deepEqual(
    items.filter((d) => d.format === "sql").map((d) => d.question),
    Object.values(sqlCases).map((c) => c.question),
  );
  assert.equal(
    items.find((d) => d.format === "debugging").exercise,
    "debug-prices",
  );
  assert.equal(
    items.find((d) => d.format === "technical").exercise,
    "dependency-order",
  );
  const SQL = await require("sql.js")();
  const db = new SQL.Database();
  db.run(seed);
  for (const [key, query] of Object.entries({
    join: "select c.id,c.name,count(o.id) from customers c left join orders o on o.customer_id=c.id group by c.id order by c.id",
    group:
      "select customer_id,sum(amount) from orders group by customer_id having count(*)>=2 order by sum(amount) desc,customer_id",
    rank: "with r as (select *,row_number() over(partition by customer_id order by amount desc,created_at desc,id) n from orders) select customer_id,id,amount from r where n<=2 order by customer_id,n",
  }))
    assert.deepEqual(db.exec(query)[0].values, sqlCases[key].expected);
  db.close();
});
