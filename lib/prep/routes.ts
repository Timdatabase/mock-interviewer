import type { Drill } from "./plan";
import { sqlCase } from "./sql";
import coding from "@/data/questions.json";
import bugs from "@/data/debug-cases.json";
import tasks from "@/data/ai-tasks.json";

export const rooms: Record<Drill["format"], string> = {
  technical: "Coding",
  debugging: "Debugging",
  "ai-assisted": "AI-assisted coding",
  "product-sense": "Product sense",
  "system-design": "System design",
  behavioral: "Behavioral",
  sql: "SQL lab",
  workshop: "Guided rehearsal",
};
export function routeDrill(
  d: Drill,
  aiAvailable: boolean,
  personalized: boolean,
) {
  const source = d.evidence;
  if (d.format === "sql") {
    const example = sqlCase(source);
    return {
      ...d,
      question: example.question,
      task: "Inspect the sample tables, write a SQLite query and compare your rows with the target.",
      check: example.check,
      followUp: example.followUp,
    };
  }
  if (d.format === "ai-assisted" && aiAvailable) {
    const q = tasks.find((t) => t.id === "ai-pagination")!;
    return { ...d, exercise: q.id, question: q.question };
  }
  if (d.format === "debugging" || d.format === "ai-assisted") {
    const id = /cache|lru/i.test(source)
      ? "debug-cache"
      : /limit|throttl/i.test(source)
        ? "debug-traffic"
        : /validat|sensor/i.test(source)
          ? "debug-sensor"
          : /interval|meeting/i.test(source)
            ? "debug-rooms"
            : "debug-prices";
    const q = bugs.find((b) => b.id === id)!;
    return {
      ...d,
      format: "debugging" as const,
      exercise: id,
      question: q.question,
    };
  }
  if (d.format !== "technical" || personalized || d.question === source)
    return d;
  const id: Record<string, string> = {
    "Graph traversal": /bfs|shortest/i.test(source)
      ? "route-hops"
      : "dependency-order",
    Trees: "tree-levels",
    "Dynamic programming": "coin-cost",
    "Arrays and strings": /string|window/i.test(source)
      ? "unique-window"
      : "pair-budget",
    "Live coding": "merge-bookings",
  };
  const q = coding.find((x) => x.id === id[d.title]);
  if (!q) return d;
  const extra: Record<string, [string, string, string]> = {
    "pair-budget": [
      "Trace a lookup table of earlier prices and their indices.",
      "What if two items have the same price?",
      "Use distinct indices, test duplicates and explain lookup cost.",
    ],
    "merge-bookings": [
      "Sort the intervals, then trace when to extend the last booking.",
      "What if the input arrives already sorted?",
      "Check nested, touching and disjoint intervals.",
    ],
    "unique-window": [
      "Trace a moving window and explain when its left edge must advance.",
      "Can the left edge ever move backwards?",
      "Test repeated characters, empty strings and nonadjacent duplicates.",
    ],
    "tree-levels": [
      "Sketch a queue after each level of an uneven tree.",
      "How do you know a level is complete?",
      "Check empty and one-sided trees and bound the queue size.",
    ],
    "route-hops": [
      "Trace a queue on a directed graph with a cycle.",
      "How would you reconstruct the shortest path?",
      "Handle identical endpoints, cycles and unreachable nodes.",
    ],
  };
  const [task, followUp, check] = extra[q.id] ?? [d.task, d.followUp, d.check];
  return { ...d, question: q.question, exercise: q.id, task, followUp, check };
}
