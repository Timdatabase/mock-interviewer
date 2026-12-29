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
