import { z } from "zod";
const str = z.string(),
  num = z.number(),
  optional = str.optional(),
  count = z.int().nonnegative();
const point = z.object({ x: num, y: num });
const endpoint = point.extend({ node: optional });
const shape = z.union([
  point.extend({
    id: str,
    kind: z.enum(["service", "database", "ellipse", "diamond", "text"]),
    w: num.positive(),
    h: num.positive(),
    label: str,
  }),
  z.object({
    id: str,
    kind: z.literal("arrow"),
    start: endpoint,
    end: endpoint,
    label: str,
  }),
  z.object({ id: str, kind: z.literal("pen"), points: z.array(point).min(1) }),
]);
const run = z.object({
  language: str,
  passed: count,
  total: count,
  code: optional,
  error: optional,
  failures: z.array(
    z.object({
      name: str,
      input: optional,
      expected: optional,
      actual: optional,
    }),
  ),
});
const question = z.object({
  id: optional,
  title: str,
  prompt: optional,
  language: optional,
  difficulty: optional,
  work: z
    .object({ notes: str, code: str, diagram: z.array(shape).optional() })
    .optional(),
  stale: z.boolean(),
  passed: count,
  total: count,
  runs: z.array(run),
});
export const feedback = z.object({ strength: str, gap: str, nextStep: str });
export const progressSchema = z.object({
  id: z.uuid(),
  date: count.max(8640000000000000),
  format: z.enum([
    "technical",
    "ai-assisted",
    "debugging",
    "behavioral",
    "system-design",
    "product-sense",
    "resume-grill",
  ]),
  seconds: count,
  hints: count,
  level: str,
  questions: z.array(question),
  passed: count,
  total: count,
  tests: num.nullable(),
  self: num.nullable(),
  ratings: z.array(count.max(2).nullable()),
  prompts: z.array(str),
  reflection: str,
  details: z.boolean(),
  feedback: feedback.optional(),
});
