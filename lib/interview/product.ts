export const productSteps = ["User & goal", "Problem", "Decision", "Success"];
export const productReview = [
  "Could someone tell who you chose to serve and why their problem matters?",
  "What evidence supports your diagnosis? Which assumption would you test first?",
  "Which alternative did you give up, and what would change your decision?",
  "How would you measure success over time and detect harm to other users?",
];
export function productPrompts(topic?: string) {
  if (topic === "metrics")
    return [
      "Who should benefit, and what outcome matters to them?",
      "What could explain the numbers? Which segments or data quality checks would you start with?",
      "Which evidence would distinguish the explanations and change your decision?",
      "Define a primary metric, denominator, time window and guardrail.",
    ];
  if (topic === "experimentation")
    return [
      "Who is affected and what change do you expect?",
      "What else could explain the outcome? Where could groups influence each other?",
      "Design the test. Choose a comparison group, unit of assignment and rollout plan.",
      "Which result would justify launch? What would make you stop early?",
    ];
  if (topic === "strategy")
    return [
      "Whose needs would you serve, and why is this a fit for the business?",
      "What is missing today? Consider alternatives and competitive pressure.",
      "Compare two paths. Where would you invest first, and what would you decline?",
      "What would you need to see in the first quarter to keep investing?",
    ];
  return [
    "Who are you designing for? Choose a segment and describe the outcome they want.",
    "Walk through the experience. Which pain point matters most, and why?",
    "Compare two ideas. What would you ship first, and what would you leave out?",
    "Choose a success metric and a guardrail. How would you test your riskiest assumption?",
  ];
}
export function productNotes(
  values: string[],
  followUp: string,
  labels: readonly string[] = productSteps,
) {
  return values
    .map((v, i) =>
      v.trim()
        ? (labels[i] ?? "Follow-up · " + followUp) + "\n" + v.trim()
        : "",
    )
    .filter(Boolean)
    .join("\n\n");
}
export function productGuidance(level: string, followUp: string) {
  const depth =
    level === "senior"
      ? "Challenge strategic fit, opportunity cost and second-order effects."
      : level === "junior"
        ? "Ask for a concrete user journey and a simple first test."
        : "Probe prioritization, evidence and measurable outcomes.";
  return (
    "Run a product sense case for a product manager. Let the candidate pick a user, explain the problem, weigh alternatives and propose a way to measure success. " +
    depth +
    " Avoid coding and architecture questions. After a recommendation, ask this follow-up once if relevant and wait for their response: " +
    followUp
  );
}
