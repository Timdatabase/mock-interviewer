import type { SessionConfig } from "./config";
import type { Shape } from "./diagram";
import type { RunRecord } from "@/components/CodeWorkspace";
import { resumeReview } from "./resume";
import { productReview } from "./product";

export type Format = SessionConfig["interviewType"];
export const formatNames: Record<Format, string> = {
  "resume-grill": "Resume Grill",
  technical: "Coding",
  debugging: "Debugging",
  "ai-assisted": "AI-assisted coding",
  "product-sense": "Product sense",
  behavioral: "Behavioral",
  "system-design": "System design",
};
export interface Answer {
  id: string;
  question: string;
  prompt: string;
  notes: string;
  code: string;
  language?: string;
  difficulty?: string;
  diagram?: Shape[];
}
export const ratingLabels = ["Missed", "Partial", "Strong"];
export function percentage(part: number, total: number) {
  return total ? Math.round((100 * part) / total) : null;
}
export function selfScore(ratings: number[], count: number) {
  if (
    !count ||
    ratings.length !== count ||
    Array.from(ratings).some((r) => ![0, 1, 2].includes(r))
  )
    return null;
  return percentage(
    ratings.reduce((sum, n) => sum + n, 0),
    count * 2,
  );
}
const preview = (value: unknown) =>
  (JSON.stringify(value) ?? "undefined").slice(0, 800);
function attempt(answer: Answer, runs: RunRecord[], details: boolean) {
  const custom = answer.id.startsWith("custom-");
  const history = runs.filter((run) => run.questionId === answer.id);
  const last = history.at(-1);
  const current =
    last && last.code === answer.code && last.language === answer.language;
  const scored = current && !last.result.error ? last.result.cases : [];
  return {
    id: custom ? undefined : answer.id,
    title:
      custom && !details
        ? answer.id.startsWith("custom-resume-")
          ? "Résumé experience"
          : "Custom question"
        : answer.question,
    prompt: !custom || details ? answer.prompt : undefined,
    language: answer.language,
    difficulty: answer.difficulty,
    work: details
      ? { code: answer.code, notes: answer.notes, diagram: answer.diagram }
      : undefined,
    stale: !!last && !current,
    passed: scored.filter((c) => c.passed).length,
    total: scored.length,
    runs: history.map(({ result, language, code }) => ({
      language,
      passed: result.cases.filter((c) => c.passed).length,
      total: result.cases.length,
      code: details ? code : undefined,
      error: result.error
        ? details
          ? result.error
          : "Execution stopped"
        : undefined,
      failures: result.cases
        .filter((c) => !c.passed)
        .map((c) => ({
          name: c.name,
          ...(details
            ? {
                input: preview(c.args),
                expected: preview(c.expected),
                actual: c.error || preview(c.actual),
              }
            : {}),
        })),
    })),
  };
}
export function sessionRecord(
  session: {
    id: string;
    date: number;
    format: Format;
    seconds: number;
    answers: Answer[];
    runs: RunRecord[];
    hints: number;
    level: string;
  },
  ratings: number[],
  reflection: string,
  details: boolean,
) {
  const { answers, runs, ...info } = session;
  const questions = answers.map((a) => attempt(a, runs, details));
  const prompts = reviewQuestions(info.format);
  const passed = questions.reduce((sum, q) => sum + q.passed, 0);
  const total = questions.reduce((sum, q) => sum + q.total, 0);
  return {
    ...info,
    questions,
    passed,
    total,
    tests: percentage(passed, total),
    self: selfScore(ratings, prompts.length),
    ratings,
    prompts,
    reflection: details ? reflection : "",
    details,
  };
}
export type Feedback = { strength: string; gap: string; nextStep: string };
export type SessionRecord = ReturnType<typeof sessionRecord> & {
  feedback?: Feedback;
};
export type SessionInput = Parameters<typeof sessionRecord>[0];
export function reviewQuestions(format: Format) {
  if (format === "resume-grill") return resumeReview;
  const debugging = format === "debugging",
    product = format === "product-sense",
    aiMode = format === "ai-assisted";
  return debugging
    ? [
        "What was the smallest input that reproduced the failure?",
        "Where did the original code first go wrong, and why did you choose a repair or rewrite?",
        "Which new test would catch the bug if it returned?",
      ]
    : product
      ? productReview
      : format === "behavioral"
        ? [
            "Did you explain the situation and your own responsibility?",
            "Were your actions specific, with a concrete result?",
            "What did you learn or change afterward?",
          ]
        : aiMode
          ? [
              "Did you clarify the task and delegate a useful, specific subtask?",
              "Which AI suggestions did you accept, change, or reject—and why?",
              "Did you review and run the generated code, test edge cases, and explain its behavior?",
            ]
          : format === "technical"
            ? [
                "Did you clarify inputs, constraints, and edge cases?",
                "Did you explain your approach and its time and space costs?",
                "Which examples would you test, and what remains unverified?",
              ]
            : [
                "Did you define requirements and estimate scale?",
                "Did you explain tradeoffs and failure behavior?",
                "Which bottleneck would you investigate first?",
              ];
}

// Rows are newest first. A successful retry retires the earlier failure.
export function reviewFocus(rows: SessionRecord[], metric: "tests" | "self") {
  const seen = new Set<string>();
  for (const row of rows) {
    if (metric === "self") {
      if (row.self === null || seen.has(row.format)) continue;
      seen.add(row.format);
      const weakest = Math.min(...row.ratings);
      if (weakest < 2)
        return { id: row.id, text: row.prompts[row.ratings.indexOf(weakest)] };
    } else {
      for (const q of row.questions) {
        if (!q.id || !q.total || seen.has(q.id)) continue;
        seen.add(q.id);
        if (q.passed < q.total)
          return {
            id: row.id,
            text: q.title + " · " + q.runs.at(-1)?.failures[0]?.name,
          };
      }
    }
  }
}
