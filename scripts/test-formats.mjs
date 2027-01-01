import { build } from "esbuild";
import { test } from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
const { outputFiles } = await build({
  stdin: {
    contents:
      'export * from "./lib/interview/resume";export * from "./lib/schemas/progress";export * from "./lib/interview/progress";export * from "./lib/runner/python-program";export * from "./lib/interview/config";export * from "./lib/interview/questions";export * from "./lib/interview/product";export * from "./lib/interview/opening";export * from "./lib/prep/plan"',
    resolveDir: process.cwd(),
  },
  platform: "node",
  format: "esm",
  bundle: true,
  write: false,
  plugins: [
    {
      name: "server",
      setup(b) {
        b.onResolve({ filter: /^(server-only|zod)$/ }, (args) => ({
          path: args.path,
          namespace: "mock",
        }));
        b.onLoad({ filter: /.*/, namespace: "mock" }, () => ({
          contents: "export const z=globalThis.testZod",
        }));
      },
    },
  ],
});
globalThis.testZod = z;
const {
  experiencesFrom,
  makeRound,
  modes,
  reviewClaim,
  resumeContext,
  progressSchema,
  reviewFocus,
  selfScore,
  sessionRecord,
  reviewQuestions,
  pythonProgram,
  configSchema,
  isCodingInterview,
  topicOptions,
  matchingQuestions,
  publicQuestion,
  productNotes,
  productGuidance,
  buildInterviewOpening,
  localDrills,
} = await import(
  "data:text/javascript;base64," +
    Buffer.from(outputFiles[0].contents).toString("base64")
);
test("product cases cover six topics and preserve personalized roles", () => {
  const config = configSchema.parse({ interviewType: "product-sense" });
  assert.equal(config.role, "Product Manager");
  assert.equal(
    configSchema.parse({ ...config, role: "Growth PM" }).role,
    "Growth PM",
  );
  assert.equal(isCodingInterview(config.interviewType), false);
  const cases = matchingQuestions(config);
  assert.equal(new Set(cases.map((c) => c.id)).size, 18);
  for (const tag of topicOptions["product-sense"]) {
    const picked = matchingQuestions({ ...config, tags: [tag] });
    assert.equal(picked.length, 3);
    for (const q of picked) {
      const p = publicQuestion(q);
      assert.equal(p.productTopic, tag);
      assert(p.followUp?.includes("?") && p.constraints.length);
      assert(productGuidance("senior", p.followUp).includes(p.followUp));
    }
  }
  assert.match(buildInterviewOpening(config), /product case/);
  assert.match(
    productNotes(
      ["Readers", "", "Ship one reminder", "", "Stop"],
      "What changed?",
    ),
    /Decision\nShip one reminder[\s\S]*What changed\?\nStop/,
  );
});
test("prep guides recognize product interviews and explicit exclusions", () => {
  const drills = localDrills(
    "Product sense interview. Define success metrics.",
  );
  assert(
    drills.length >= 2 && drills.every((d) => d.format === "product-sense"),
  );
  assert(
    localDrills("No product sense. Practice behavioral stories.").every(
      (d) => d.format === "behavioral",
    ),
  );
});

test("Debugging offers faulty implementations across all three levels", async () => {
  const config = configSchema.parse({ interviewType: "debugging" });
  assert(isCodingInterview(config.interviewType));
  const tasks = matchingQuestions(config);
  assert.equal(new Set(tasks.map((q) => q.id)).size, 9);
  for (const problemDifficulty of ["easy", "medium", "hard"])
    assert.equal(matchingQuestions({ ...config, problemDifficulty }).length, 3);
  for (const tag of topicOptions.debugging)
    assert(matchingQuestions({ ...config, tags: [tag] }).length);
  const { loadPyodide } = await import("pyodide");
  const py = await loadPyodide();
  const { readFile } = await import("node:fs/promises");
  const { runInThisContext } = await import("node:vm");
  const { isDeepStrictEqual } = await import("node:util");
  await import("./prepare-runner.mjs");
  globalThis.self = globalThis;
  let result;
  globalThis.postMessage = (message) => {
    result = message;
  };
  runInThisContext(await readFile("public/_runner/runner.js", "utf8"));
  // The three shared tasks have reference solutions in test-assistant.
  const fixes = {
    "debug-prices": "function solve(a,b){return a.filter(x=>x<=b)}",
    "debug-sensor": "function solve(a){return a.filter(Number.isInteger)}",
    "debug-queue": "function solve(a){return [...new Set(a)]}",
    "debug-cache":
      "function solve(a,n){let c=[],miss=0;for(const k of a){if(!c.includes(k))miss++;c=c.filter(x=>x!==k);c.push(k);if(c.length>n)c.shift()}return miss}",
    "debug-traffic":
      "function solve(a,w,n){let q=[];return a.map(t=>{q=q.filter(x=>x>t-w);if(q.length>=n)return false;q.push(t);return true})}",
    "debug-rooms":
      "function solve(a){return Math.max(0,...a.map(([t])=>a.filter(([s,e])=>s<=t&&t<e).length))}",
  };
  for (const task of tasks) {
    const q = publicQuestion(task);
    assert.doesNotMatch([q.question, ...q.constraints].join(" "), /partner/i);
    assert(q.testCases.length >= 4);
    for (const language of ["javascript", "typescript", "python"]) {
      const data = {
        code: q.starterCodes[language],
        language,
        tests: q.testCases,
        questionId: q.id,
      };
      assert.match(data.code, /^(?:function|def) solve\(/m);
      if (language === "python") {
        const output = JSON.parse(py.runPython(pythonProgram(data)));
        assert.equal(output.cases.length, data.tests.length, q.id);
        assert(
          output.cases.some(
            (r, i) =>
              r.error || !isDeepStrictEqual(r.actual, data.tests[i].expected),
          ),
          q.id,
        );
      } else {
        await self.onmessage({ data });
        assert.equal(
          result.cases.length,
          data.tests.length,
          result.error || q.id,
        );
        assert(
          result.cases.some((r) => !r.passed),
          q.id,
        );
      }
    }
    if (fixes[q.id]) {
      await self.onmessage({
        data: {
          language: "javascript",
          code: fixes[q.id],
          tests: q.testCases,
          questionId: q.id,
        },
      });
      assert.equal(
        result.cases.filter((r) => r.passed).length,
        q.testCases.length,
        q.id,
      );
    }
  }
});

test("ratings are complete, format-specific and independent of test scores", () => {
  for (const format of Object.keys(topicOptions)) {
    const n = reviewQuestions(format).length;
    assert(n >= 3);
    assert.equal(selfScore(Array(n).fill(1), n), 50);
    assert.equal(selfScore(Array(n).fill(0), n), 0);
    assert.equal(selfScore(Array(n).fill(2), n), 100);
    const incomplete = [];
    incomplete[n - 1] = 2;
    assert.equal(selfScore(incomplete, n), null);
  }
});
test("progress keeps earlier mistakes but scores only completed runs on final drafts", () => {
  const answer = {
    id: "custom-prep-2",
    question: "secret title",
    prompt: "secret prompt",
    language: "python",
    notes: "secret notes",
    code: "secret code",
  };
  const run = {
    questionId: answer.id,
    code: answer.code,
    language: answer.language,
    result: {
      cases: [
        {
          name: "Case",
          args: [0],
          actual: "secret actual",
          expected: 3,
          passed: false,
        },
      ],
    },
  };
  const session = { format: "debugging", answers: [answer], runs: [run] };
  const summary = sessionRecord(session, [], "secret reflection", false);
  assert.equal(summary.self, null);
  assert.equal(summary.tests, 0);
  assert(!JSON.stringify(summary).includes("secret"));
  const pass = { ...run, result: { cases: [{ passed: true }] } };
  const saved = sessionRecord(
    { ...session, runs: [run, pass] },
    [2, 2, 1],
    "gap",
    true,
  );
  assert.equal(saved.tests, 100);
  assert.equal(saved.self, 83);
  assert.equal(
    saved.questions[0].runs[0].failures[0].actual,
    '"secret actual"',
  );
  assert.equal(saved.reflection, "gap");
  for (const changed of [
    { ...run, code: "old" },
    { ...run, language: "javascript" },
    { ...run, result: { ...run.result, error: "timeout" } },
  ]) {
    assert.equal(
      sessionRecord({ ...session, runs: [pass, changed] }, [], "", false).tests,
      null,
    );
  }
});
test("successful retries retire an earlier review suggestion", () => {
  const failed = {
    id: "first",
    format: "debugging",
    ratings: [1, 0, 2],
    prompts: ["a", "b", "c"],
    self: 50,
    questions: [
      {
        title: "Price",
        id: "price",
        total: 2,
        passed: 1,
        runs: [{ failures: [{ name: "Boundary" }] }],
      },
    ],
  };
  const fixed = {
    ...failed,
    id: "second",
    ratings: [2, 2, 2],
    self: 100,
    questions: [{ ...failed.questions[0], passed: 2 }],
  };
  assert.equal(reviewFocus([failed], "tests").text, "Price · Boundary");
  assert.equal(reviewFocus([failed], "self").text, "b");
  for (const metric of ["self", "tests"])
    assert.equal(reviewFocus([fixed, failed], metric), undefined);
});
test("account records accept partial ratings, detailed work and feedback, reject unsafe IDs", () => {
  const session = {
    id: crypto.randomUUID(),
    date: Date.now(),
    seconds: 30,
    level: "mid",
    format: "system-design",
    answers: [
      {
        id: "test",
        question: "Queue",
        prompt: "Design a queue",
        notes: "Use retries",
        code: "",
        diagram: [
          {
            id: "a",
            kind: "service",
            label: "queue",
            x: 0,
            y: 0,
            w: 10,
            h: 20,
          },
        ],
      },
    ],
    runs: [],
    hints: 0,
  };
  const ratings = [];
  ratings[2] = 2;
  const data = JSON.parse(
    JSON.stringify(sessionRecord(session, ratings, "Retry", true)),
  );
  data.feedback = { strength: "Good", gap: "Load", nextStep: "Estimate" };
  assert.deepEqual(progressSchema.parse({ ...data, owner: "other" }), data);
  assert(!progressSchema.safeParse({ ...data, id: "../other" }).success);
  assert.equal(data.self, null);
});
test("Resume Grill ranks guide matches, handles wrapped lines and limits contact exposure", () => {
  const items = experiencesFrom(
    "person@example.org +1 555 123 4567\nBuilt a dashboard for 200 users.\n## Platform role\n• Reduced latency by 42%\nusing Redis.\n• Reduced latency by 42% using Redis.",
    "Redis",
  );
  assert.equal(items.length, 2);
  assert.equal(items[0].number, "42%");
  assert.deepEqual(items[0].matched, ["redis"]);
  assert.equal(
    new Set(Object.keys(modes).map((m) => makeRound(items[0], m, 0).prompts[0]))
      .size,
    4,
  );
  const round = makeRound(items[0], "technical", 0);
  assert.match(resumeContext(round), /Redis/);
  assert.match(round.prompts[2], /42%/);
  assert(
    reviewClaim("I chose it because I measured the baseline", items[0]).every(
      (c) => c.found,
    ),
  );
  assert(reviewClaim("", items[0]).every((c) => !c.found));
  assert(
    localDrills("Walk through your résumé.").some(
      (d) => d.format === "resume-grill",
    ),
  );
  assert(
    !localDrills("No resume grill. Practice coding.").some(
      (d) => d.format === "resume-grill",
    ),
  );
});
test("Résumé progress omits claims and work unless explicitly included", () => {
  const { question: q } = makeRound(
    experiencesFrom("Launched a private study for 420 users.")[0],
    "pressure",
    0,
  );
  const session = {
    id: crypto.randomUUID(),
    level: "mid",
    format: "resume-grill",
    seconds: 30,
    hints: 0,
    date: Date.now(),
    runs: [],
    answers: [
      {
        id: q.id,
        prompt: q.question,
        question: q.title,
        code: "",
        notes: "private notes",
      },
    ],
  };
  for (const details of [false, true]) {
    const record = progressSchema.parse(
      sessionRecord(session, [], "private reflection", details),
    );
    assert.equal(record.prompts.length, 4);
    assert.equal(/private|420/.test(JSON.stringify(record)), details);
  }
});

test("Explicit résumé round takes priority over related tools", () => {
  assert.equal(
    localDrills("Resume grill covering Redis and latency")[0].format,
    "resume-grill",
  );
});
test("Group employer, dates, role and wrapped achievements into one interview per experience", () => {
  const items = experiencesFrom(`Candidate Name
candidate@example.com
Experience
Northwind   May 2024 – August 2024
Platform Engineer    Austin, TX
• Built a tool for
hundreds of experiments
• Developed workflows for 5 teams
• Engineered performance benchmarks
Brightline   May 2025 – Present
Product Manager
• Launched a new product
• Interviewed customers
Projects
Task Tracker | React
• Built notifications
Education
University name`);
  assert.equal(items.length, 3);
  assert.deepEqual(
    items.map((x) => x.highlights.length),
    [3, 2, 1],
  );
  assert.match(items[0].subtitle, /Platform Engineer/);
  assert.match(items[0].highlights[0], /hundreds/);
  assert(!JSON.stringify(items).includes("candidate@example.com"));
  const rounds = items.map((item, i) => makeRound(item, "project", i));
  const context = resumeContext(rounds[0], rounds.slice(0, 2));
  for (const word of ["Northwind", "benchmarks", "Brightline"])
    assert(context.includes(word));
  assert(!context.includes("Task Tracker"));
  assert.match(rounds[0].prompts[1], /workflows/);
});
test("Unheaded bullets form one experience, manual headings split roles", () => {
  const text = "• Built a prototype.\n• Presented a demo.\n• Led a rollout.";
  assert.equal(experiencesFrom(text).length, 1);
  assert.equal(experiencesFrom(text + "\n## Second role\n" + text).length, 2);
});
