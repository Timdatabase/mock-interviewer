import { build } from "esbuild";
import { test } from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
const { outputFiles } = await build({
  stdin: {
    contents:
      'export * from "./lib/interview/config";export * from "./lib/interview/questions";export * from "./lib/interview/product";export * from "./lib/interview/opening";export * from "./lib/prep/plan"',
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
