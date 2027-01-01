import { z } from "zod";

export const drillSchema = z.object({
  title: z.string().min(1).max(90),
  format: z.enum([
    "technical",
    "behavioral",
    "system-design",
    "product-sense",
    "resume-grill",
    "debugging",
    "sql",
    "workshop",
    "ai-assisted",
  ]),
  evidence: z.string().min(2).max(240),
  task: z.string().min(8).max(500),
  question: z.string().min(8).max(800),
  followUp: z.string().min(8).max(400),
  check: z.string().min(8).max(400),
});
export type Drill = z.infer<typeof drillSchema> & { exercise?: string };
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
    /\br[eé]sum[eé]|\bcv\b|project defense|grill your experience/i,
    "resume-grill",
    "Resume Grill",
    "Choose an experience related to this round. Explain your role, evidence and tradeoffs.",
    "What can you personally defend about the most relevant achievement on your résumé?",
    "How could a teammate verify your contribution?",
    "Distinguish your work from the team’s and explain how you measured the outcome.",
  ],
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
    /\bsql\b|relational database|window functions|\bjoins?\b(?= (?:and |on )?(?:aggregat|table|sql))|group by/i,
    "sql",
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
    /\b(react|frontend|front.end|web ui)\b/i,
    "workshop",
    "Frontend engineering",
    "Model loading, success, empty and error states. Trace two requests that finish out of order.",
    "Implement a debounced autocomplete function that accepts a query, fetchSuggestions and a render callback. Render only the latest results.",
    "What happens when the user clears the field mid-request?",
    "Test stale responses, cancellation, keyboard interaction and errors.",
  ],
  [
    /\b(debug(?:ging)?|refactor(?:ing)?|code review|bug fixes|fix(?:ing)? bugs|faulty code|broken (?:implementation|code)|unit testing)\b/i,
    "debugging",
    "Debugging and tests",
    "Run the supplied implementation, isolate a failing input and trace it before changing code.",
    "Diagnose the failing implementation. Repair it or rewrite it and add a regression case.",
    "What is the smallest input that would have exposed the bug?",
    "Explain the cause, verify the fix and cover a boundary case.",
  ],
  [
    /ai[- ]assisted (?:coding|programming)|coding with ai|use (?:an? )?ai (?:coding )?assistant/i,
    "ai-assisted",
    "AI-assisted coding",
    "Clarify the task, delegate one change and inspect the result before applying it.",
    "Review a pagination helper and demonstrate the corrected behavior.",
    "What did you reject from the proposed solution?",
    "Run the tests and explain which edge cases remain uncovered.",
  ],
  [
    /\b(presentation|present your|present a|pitch deck|demo your|presenting)\b/i,
    "workshop",
    "Presentation rehearsal",
    "Write a short opening, rehearse the argument aloud and reserve time for questions.",
    "Present a recommendation for the audience in your guide. What decision do you want them to make?",
    "A skeptical listener challenges your strongest assumption. How do you respond?",
    "State the decision early, support it with evidence and finish with a specific ask.",
  ],
  [
    /market sizing|estimat(?:e|ion) (?:the )?market|business case|case study|consulting case/i,
    "workshop",
    "Case analysis",
    "Define the decision and break the problem down into measurable drivers. Estimate each with units.",
    "Estimate the opportunity described in your brief and recommend whether to invest.",
    "If your largest assumption is off by half, does your decision change?",
    "State assumptions, show the calculation, check the scale and give a recommendation.",
  ],
  [
    /machine learning|model evaluation|model training|\bml\b|precision and recall/i,
    "workshop",
    "Model evaluation",
    "Set a baseline, choose a data split and compare the cost of errors.",
    "Choose an evaluation plan for the model in your guide. What could make offline results misleading?",
    "How would you detect drift after launch?",
    "Explain a baseline, leakage risk, a metric and how to monitor it in production.",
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
    /(?:personal|your|a time you experienced) failure|mistake|setback|constructive feedback|you failed/i,
    "behavioral",
    "Learning from setbacks",
    "Choose a setback with a clear consequence. Write down the first signal you missed and what changed afterward.",
    "Tell me about a mistake you owned that affected someone else. How did you repair it?",
    "How do you know the change prevented a repeat?",
    "Take responsibility, describe the recovery and show a lasting change.",
  ],
  [
    /leadership|ambiguity|ownership|mentoring/i,
    "behavioral",
    "Ownership",
    "Map one ambiguous decision to its constraints, options and measurable outcome.",
    "Tell me about a time you took ownership when the priorities were unclear.",
    "What did you deliberately leave out and who challenged that choice?",
    "Separate your decisions from team effort and give a concrete result.",
  ],
  [
    /project|deep dive|portfolio/i,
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
    /coding|algorithms?|data structures?|leetcode|\bdsa\b|pair programming/i,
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
    .split(/[\n•;]+|(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(
      (s) =>
        s.length >= 2 &&
        !/^(?:https?:|when:|where:|zoom link|meeting id|passcode|interview logistics)|\S+@\S+|reschedule|confirm your availability/i.test(
          s,
        ),
    );
  const results: Drill[] = [];
  const add = (d: Drill) => {
    if (
      !results.some(
        (x) =>
          x.question === d.question &&
          (d.format !== "sql" || d.evidence === x.evidence),
      )
    )
      results.push(d);
  };
  for (const line of lines) {
    const matches = topics.filter(([pattern]) => {
      const i = line.search(pattern);
      if (i < 0) return false;
      const lead = line
        .slice(0, i)
        .split(/\b(?:but|instead|however|except|focus on)\b/i)
        .at(-1)!;
      return (
        !/\b(?:no|not|without|won’t|won't|skip|exclude|excluding|avoid)\b(?! only)[^.;]{0,70}$/i.test(
          lead,
        ) &&
        !/^.{0,30}\b(?:is |will be )?(?:not required|excluded|won't be tested|not covered)\b/i.test(
          line.slice(i),
        )
      );
    });
    const direct =
      line.endsWith("?") &&
      line.length <= 800 &&
      !/availability|schedule a|available (on|at)/i.test(line);
    if (
      matches.some((t) => t[1] === "debugging") &&
      !/system design|architecture/i.test(line)
    ) {
      const cache = matches.findIndex((t) => t[2] === "Caching");
      if (cache >= 0) matches.splice(cache, 1);
    }
    if (direct && matches.length) {
      const [, format, title, task, , followUp, check] = matches[0];
      add({
        format,
        title,
        evidence: line.slice(0, 240),
        task,
        question: line,
        followUp,
        check,
      });
      continue;
    }
    if (matches.length) {
      for (const [
        pattern,
        format,
        title,
        task,
        question,
        followUp,
        check,
      ] of matches) {
        if (
          title === "Live coding" &&
          matches.some(
            (t) =>
              ["technical", "debugging", "ai-assisted", "sql"].includes(t[1]) &&
              t[2] !== title,
          )
        )
          continue;
        if (
          title === "Behavioral stories" &&
          matches.some((t) => t[1] === "behavioral" && t[2] !== title)
        )
          continue;
        const start = Math.max(0, line.search(pattern) - 80);
        add({
          format,
          title,
          evidence: line.slice(start, start + 240),
          task,
          question,
          followUp,
          check,
        });
      }
      continue;
    }
    if (
      line.length < 8 ||
      topics.some(([pattern]) => pattern.test(line)) ||
      /\b(?:no|not|skip|exclude|without|won't)\b/i.test(line)
    )
      continue;
    if (
      !direct &&
      !/^[-*•]|^\d+[.):]|^.{2,60}:|^.{2,50}\b(?:minutes?|mins?)\b/i.test(
        line,
      ) &&
      !/\b(?:round|assessment|exercise|practice|prepare|focus|expect|evaluate|interview|demonstrate|build|implement|walk through|task)\b/i.test(
        line,
      ) &&
      lines.length > 1
    )
      continue;
    if (
      /^(?:\w+\s+){0,4}(?:final round|interview guide|interview process|interview preparation|interview prep|interview schedule)\s*:?$/i.test(
        line,
      )
    )
      continue;
    if (
      /^(?:[-* ]*)?(?:join|log in|show up|bring|arrive|dress|contact|use zoom|click|time zone|location|date|duration|schedule|please bring|please arrive)\b/i.test(
        line,
      )
    )
      continue;
    const evidence = line.slice(0, 240);
    add({
      format: "workshop",
      title:
        evidence.replace(/^round\s*\d+\s*[:-]?\s*/i, "").slice(0, 65) ||
        "Focused rehearsal",
      evidence,
      task: "Define what you need to deliver. Work through one concrete example, then challenge your assumptions.",
      question: direct
        ? line
        : "Work through this instruction from your guide: “" +
          evidence +
          "” Show the steps you would take and the result you expect.",
      followUp:
        "Which constraint would change your approach? Rework the example with that constraint.",
      check:
        "Show a concrete result, justify one tradeoff and explain how you would verify your answer.",
    });
  }
  if (!results.length)
    throw Error(
      "Add details about the role, interview rounds or skills to practice.",
    );
  // Cover each distinct round before spending limited time on related variants.
  const specificCoding = results.some(
    (d) => d.format === "technical" && d.title !== "Live coding",
  );
  const ordered = results
    .filter((d) => !(specificCoding && d.title === "Live coding"))
    .sort(
      (a, b) =>
        Number(
          /\b(?:critical|primary|main focus|must|priority|most important)\b/i.test(
            b.evidence,
          ),
        ) -
        Number(
          /\b(?:critical|primary|main focus|must|priority|most important)\b/i.test(
            a.evidence,
          ),
        ),
    );
  const first = ordered.filter(
    (d, i) => ordered.findIndex((x) => x.format === d.format) === i,
  );
  return [...first, ...ordered.filter((d) => !first.includes(d))].slice(0, 12);
}

export function schedule(drills: Drill[], days: number, minutes: number) {
  const count = Math.min(
    drills.length,
    days * Math.max(1, Math.floor(minutes / 15)),
  );
  const slots = Math.max(
    days,
    count,
    days * Math.min(count, Math.ceil(minutes / 45)),
  );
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
