import { build } from "esbuild";
import { test } from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
const { outputFiles } = await build({
  stdin: {
    contents:
      'export * from "./lib/runner/python-program";export * from "./lib/interview/config";export * from "./lib/interview/questions";export * from "./lib/interview/product";export * from "./lib/interview/opening";export * from "./lib/prep/plan"',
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
