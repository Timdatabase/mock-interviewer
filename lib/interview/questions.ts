import "server-only";
import questions from "@/data/questions.json";
import productCases from "@/data/product-cases.json";
import debugCases from "@/data/debug-cases.json";
import aiTasks from "@/data/ai-tasks.json";
import { isCodingInterview } from "./config";
import { interviewQuestionListSchema } from "@/lib/schemas/question";
import type { SessionConfig } from "./config";
const products = productCases.map(({ topic, constraint, ...item }) => ({
  ...item,
  company: "Generic",
  role: "Product Manager",
  interviewType: "product-sense",
  round: "product-sense",
  tags: [topic],
  topics: [topic],
  constraints: [constraint],
  difficulty: "mid",
  sourceType: "ai_generated",
  sourceNotes: "Original fictional product case for practice.",
  dateAdded: "2026-12-30",
}));
const sharedDebugTopics = {
  "ai-pagination": "boundaries",
  "ai-logs": "validation",
  "ai-config": "validation",
} as const;
const debugging = [
  ...debugCases.map(({ javascript, python, ...item }) => ({
    ...item,
    starterCode: javascript,
    starterCodes: {
      javascript,
      python,
      typescript: javascript.replace(
        /function solve\(([^)]+)\)/,
        (_, args: string) =>
          "function solve(" +
          args
            .split(", ")
            .map((name) => name + ": any")
            .join(", ") +
          "): any",
      ),
    },
  })),
  ...aiTasks.flatMap((task) => {
    if (!Object.hasOwn(sharedDebugTopics, task.id)) return [];
    // The final paragraph and second constraint describe the AI partner.
    return [
      {
        ...task,
        id: task.id.replace("ai-", "debug-"),
        question: task.question.split("\n\n").slice(0, -1).join("\n\n"),
        constraints: task.constraints.slice(0, 1),
        tags: [sharedDebugTopics[task.id as keyof typeof sharedDebugTopics]],
      },
    ];
  }),
].map((item) => ({
  ...item,
  company: "Generic",
  role: "Software Engineer",
  interviewType: "debugging",
  round: "debugging",
  topics: item.tags,
  difficulty: "mid",
  sourceType: "ai_generated",
  sourceNotes: "Fictional debugging exercise.",
  dateAdded: "2026-12-30",
  taskKind: "debug",
}));
const bank = interviewQuestionListSchema.parse([
  ...questions,
  ...aiTasks,
  ...products,
  ...debugging,
]);
export function matchingQuestions(config: SessionConfig) {
  return bank.filter(
    (q) =>
      (config.company === "Generic" ||
        q.company === "Generic" ||
        q.company.toLowerCase() === config.company.toLowerCase()) &&
      q.interviewType === config.interviewType &&
      (!isCodingInterview(config.interviewType) ||
        config.problemDifficulty === "any" ||
        q.problemDifficulty === config.problemDifficulty) &&
      (!config.tags.length || config.tags.some((t) => q.tags.includes(t))),
  );
}
export function publicQuestion(q: (typeof bank)[number]) {
  return {
    id: q.id,
    ...(q.interviewType === "product-sense"
      ? { productTopic: q.tags[0], followUp: q.followUp }
      : {}),
    title: q.title,
    question: q.question,
    examples: q.examples,
    constraints: q.constraints,
    problemDifficulty: q.problemDifficulty,
    sourceUrl: q.sourceUrl,
    starterCode: q.starterCode,
    starterCodes: q.starterCodes,
    taskKind: q.taskKind,
    testCases: q.testCases,
  };
}
export type PublicQuestion = ReturnType<typeof publicQuestion>;
