import { z } from "zod";

export const drillSchema = z.object({
  title: z.string().min(1).max(90),
  format: z.enum(["technical", "behavioral", "system-design", "product-sense"]),
  evidence: z.string().min(2).max(240),
  task: z.string().min(8).max(500),
  question: z.string().min(8).max(800),
  followUp: z.string().min(8).max(400),
  check: z.string().min(8).max(400),
});
export type Drill = z.infer<typeof drillSchema>;
export const planSchema = z.object({
  drills: z.array(drillSchema).min(1).max(12),
});
export const inputSchema = z.object({
  guide: z.string().trim().min(20).max(40000),
  days: z.number().int().min(1).max(14),
  minutes: z.number().int().min(15).max(120),
});
export type PrepInput = z.infer<typeof inputSchema>;

type Topic = [RegExp, Drill["format"], string, string, string, string, string];
const topics: Topic[] = [
  [
    /product[ -](sense|management|strategy|manager|design|improvement)|\bPM (case|interview|round)|how would you improve\b/i,
    "product-sense",
    "Product sense",
    "Pick a user group and name one painful moment. Compare two ideas and outline a first release.",
    "A community marketplace wants more first-time buyers to make a second purchase. Which problem would you solve first and why?",
    "How would you change the plan if you had only two weeks?",
    "Name the user, justify the choice, and define a success metric and a guardrail.",
  ],
  [
    /product (analytics|metrics|execution)|north[ -]star metric|a\/b test|success metrics|feature prioriti[sz]ation/i,
    "product-sense",
    "Product metrics and decisions",
    "Define a primary metric with a denominator and time period. Pick a guardrail and a decision rule.",
    "You are testing a shorter signup flow. More people register but fewer finish their first task. How would you decide whether to launch?",
    "What if most of the increase comes from one marketing channel?",
    "Compare cohorts, check tracking and explain what result would change the decision.",
  ],
  [
    /\b(graphs?|bfs|dfs|topological|dependencies)\b/i,
    "technical",
    "Graph traversal",
    "Trace a dependency graph with a cycle and a disconnected component. Label each node as unseen, active or complete.",
    "Given a list of courses and prerequisite pairs, return a valid course order or an empty list if impossible.",
    "How would you identify the exact cycle for the student?",
    "Check isolated nodes, duplicate edges and cycles. Explain time and space in terms of vertices and edges.",
  ],
  [
    /\b(trees?|binary search tree|bst)\b/i,
    "technical",
    "Trees",
    "Draw a skewed tree and a balanced one. Compare a stack with a queue for traversal.",
    "Return the first visible value at each depth when viewing a binary tree from the right.",
    "What changes for a tree too deep for recursion?",
    "Trace an empty tree and a missing right child. Bound memory by height or width.",
  ],
  [
    /dynamic programming|\bdp\b|memoization/i,
    "technical",
    "Dynamic programming",
    "Derive a recurrence by hand for four inputs before writing code.",
    "Given positive coin denominations and a target, return the fewest coins needed to reach it, or −1 if impossible. Coins may repeat.",
    "How would you reconstruct the chosen coins?",
    "Explain the base case, unreachable states and why greedy selection can fail.",
  ],
  [
    /\b(arrays?|strings?|hash\s*(maps?|tables?)|sliding window|two pointers)\b/i,
    "technical",
    "Arrays and strings",
    "Trace a sliding window and write the condition that keeps it valid.",
    "Given a string and an integer k, return the length of the longest substring containing at most k distinct characters.",
    "Can you handle a stream without storing its full history?",
    "Test k = 0 and repeated characters. Explain why each pointer moves at most n times.",
  ],
  [
    /\bsql\b|relational database|window functions/i,
    "technical",
    "SQL analysis",
    "Sketch the rows before and after grouping. Decide how to handle ties and missing data.",
    "Given orders(id, customer_id, created_at, amount), write SQL to return the two largest orders per customer, breaking ties by latest date then ID.",
    "How would you include customers without orders?",
    "Check ties, a customer with one order and the difference between ranking and filtering.",
  ],
  [
    /\b(cache|caches|caching|redis)\b/i,
    "system-design",
    "Caching",
    "Draw the read and write paths. Pick a freshness target and specify what happens on a miss.",
    "Design a product price cache for a flash sale. How do you keep checkout prices accurate during a traffic spike?",
    "What happens if a popular key expires everywhere at once?",
    "Explain invalidation, stale reads, load shedding and how to measure the hit rate.",
  ],
  [
    /system design|architecture|distributed systems?|scalab|reliability|api design|microservices/i,
    "system-design",
    "System design",
    "Estimate peak traffic and sketch an API, storage model and failure path.",
    "Design a notification service that delivers millions of reminders across time zones without duplicate sends.",
    "What if a worker crashes after sending but before recording success?",
    "Quantify throughput, justify storage and walk through retries, deduplication and monitoring.",
  ],
  [
    /\b(react|frontend|front.end|javascript|typescript|web ui)\b/i,
    "technical",
    "Frontend engineering",
    "Model loading, success, empty and error states. Trace two requests that finish out of order.",
    "Implement a debounced autocomplete function that accepts a query, fetchSuggestions and a render callback. Render only the latest results.",
    "What happens when the user clears the field mid-request?",
    "Test stale responses, cancellation, keyboard interaction and errors.",
  ],
  [
    /\b(debugging|refactoring|testing|code review|pair programming)\b/i,
    "technical",
    "Debugging and tests",
    "Reproduce a failure with the smallest input, then add a regression test.",
    "A checkout retry charges customers twice. Implement a wrapper around charge(orderId) that shares in-flight work and permits retry after failure.",
    "What if the charge succeeded but the response was lost?",
    "Demonstrate two concurrent calls, error cleanup and the limits of in-memory state.",
  ],
  [
    /conflict|disagree|collaborat|teamwork|stakeholders?|influence/i,
    "behavioral",
    "Working through disagreement",
    "Pick a disagreement where both sides had merit. Outline the stakes, your role and the eventual decision.",
    "Tell me about a disagreement with a teammate where you changed how the team made a decision.",
    "Which part of their position changed your mind?",
    "Describe the alternative fairly, name your action and give evidence of the result.",
  ],
  [
    /failure|mistake|setback|feedback|failed/i,
    "behavioral",
    "Learning from setbacks",
    "Choose a setback with a clear consequence. Write down the first signal you missed and what changed afterward.",
    "Tell me about a mistake you owned that affected someone else. How did you repair it?",
    "How do you know the change prevented a repeat?",
    "Take responsibility, describe the recovery and show a lasting change.",
  ],
  [
    /leadership|ambiguity|ownership|mentoring|prioriti[sz]/i,
    "behavioral",
    "Ownership",
    "Map one ambiguous decision to its constraints, options and measurable outcome.",
    "Tell me about a time you took ownership when the priorities were unclear.",
    "What did you deliberately leave out and who challenged that choice?",
    "Separate your decisions from team effort and give a concrete result.",
  ],
  [
    /project|resume|résumé|deep dive|portfolio/i,
    "behavioral",
    "Project deep dive",
    "Sketch your project in three parts. Choose a decision you can defend with evidence.",
    "Walk me through a project where a constraint changed your approach. What did you personally deliver?",
    "What would you change if you started again today?",
    "Explain the constraint, rejected alternative, individual contribution and impact.",
  ],
  [
    /behavioral|behavioural|\bstar\b|culture fit|values/i,
    "behavioral",
    "Behavioral stories",
    "Prepare a two-minute story using situation, task, action and result.",
    "Tell me about a time you had to deliver under pressure without compromising quality.",
    "How did you decide what to cut?",
    "Keep context brief and spend most of the answer on what you did and what changed.",
  ],
  [
    /coding|algorithms?|data structures?|leetcode|\bdsa\b|python|\bjava\b/i,
    "technical",
    "Live coding",
    "Start with a brute force solution. State an invariant, optimize and test aloud.",
    "Given meeting intervals [start, end), return the minimum number of rooms needed to hold all meetings.",
    "How would you assign a room to each meeting?",
    "Test touching endpoints, nested meetings and empty input. Justify the sorting cost.",
  ],
];

export function localDrills(guide: string): Drill[] {
  const lines = guide
    .split(/[\n•]+|(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);
  const matches: Drill[] = [];
  const excluded = /(?:\bno\b|\bnot\b|won’t|won't|skip|exclude)[^.,;]{0,40}$/i;
  for (const [
    pattern,
    format,
    title,
    task,
    question,
    followUp,
    check,
  ] of topics) {
    const line = lines.find(
      (s) => pattern.test(s) && !excluded.test(s.slice(0, s.search(pattern))),
    );
    if (!line) continue;
    const evidence = line.slice(
      Math.max(0, line.search(pattern) - 80),
      Math.max(0, line.search(pattern) - 80) + 240,
    );
    matches.push({ format, title, task, question, followUp, check, evidence });
  }
  matches.sort((a, b) => guide.indexOf(a.evidence) - guide.indexOf(b.evidence));
  const focus = lines.filter(
    (s) => s.length >= 8 && !/https?:|@|^when:|^where:/i.test(s),
  );
  const specific = focus.filter(
    (s) =>
      s.endsWith("?") &&
      s.length <= 240 &&
      !/availability|schedule a|confirm|available (on|at)|reschedule/i.test(s),
  );
  for (const line of (matches.length ? specific : focus)
    .slice(0, 4)
    .reverse()) {
    if (
      !matches.length &&
      topics.some(
        ([pattern]) =>
          pattern.test(line) &&
          excluded.test(line.slice(0, line.search(pattern))),
      )
    )
      continue;
    const evidence = line.slice(0, 240);
    const subject = matches.find((d) => d.evidence === line);
    matches.unshift({
      title: subject?.title ?? "Guide walkthrough",
      format: subject?.format ?? "behavioral",
      evidence,
      task:
        subject?.task ??
        "Identify the skill being tested in this excerpt. Prepare a concrete example and one alternative approach.",
      question: evidence.endsWith("?")
        ? evidence
        : "Your guide mentions “" +
          evidence +
          "”. How have you applied this in practice?",
      followUp:
        subject?.followUp ??
        "What was the hardest decision, and how did you verify the outcome?",
      check:
        subject?.check ??
        "Connect your answer to the excerpt. Give a specific action, a tradeoff and evidence of the outcome.",
    });
  }
  if (!matches.length)
    throw Error(
      "Add details about the role, interview rounds or skills to practice.",
    );
  return matches.slice(0, 12);
}

export function schedule(drills: Drill[], days: number, minutes: number) {
  const count = Math.min(
    drills.length,
    days * Math.max(1, Math.floor(minutes / 15)),
  );
  const slots = Math.max(days, count);
  return Array.from({ length: days }, (_, day) => {
    const start = Math.floor((day * slots) / days),
      end = Math.floor(((day + 1) * slots) / days);
    return Array.from({ length: end - start }, (_, j) => {
      const i = start + j;
      return {
        id: String(i),
        index: i % count,
        review: i >= count,
        task:
          i < count
            ? drills[i].task
            : [
                "Retry from memory. Compare with your first attempt and improve one weak point.",
                "Answer the follow-up first, then explain how it changes your original answer.",
                "Rehearse under time pressure. Give a concise answer, then defend one decision.",
              ][(Math.floor(i / count) - 1) % 3],
        minutes:
          Math.floor(minutes / (end - start)) +
          Number(j < minutes % (end - start)),
      };
    });
  });
}
