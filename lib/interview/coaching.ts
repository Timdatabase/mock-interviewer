export const hintSteps = [
  {
    label: "Guiding question",
    prompt:
      "Ask one question that helps me clarify the problem or spot an assumption.",
    fallback:
      "What must always be true for a valid answer? Explain it using one tiny example.",
  },
  {
    label: "Small nudge",
    prompt: "Suggest one angle to explore and explain why it might help.",
    fallback:
      "Work through two contrasting examples by hand. Look for information you recompute or carry between steps.",
  },
  {
    label: "Concrete next step",
    prompt:
      "Suggest one concrete next step I can try, without providing a full solution.",
    fallback:
      "Write down the smallest input that stresses your current approach. Predict the answer and trace your steps against that prediction.",
  },
] as const;

export interface CoachingCheckpoint {
  kind: "hint" | "test" | "approach";
  label: string;
  detail: string;
}

export const testFollowUp =
  "Ask one follow-up grounded in the test result I shared. If a case failed, ask about its actual versus expected behavior. If the cases passed, ask me to name an important untested case.";

export function nextPracticeStep(checkpoints: readonly CoachingCheckpoint[]) {
  if (checkpoints.some(({ kind }) => kind === "test"))
    return "Revisit the result you shared. Explain what it verifies, then add one case that tests a different assumption.";
  if (checkpoints.some(({ kind }) => kind === "hint"))
    return "Retry the problem from the point where you requested a hint. State your next step before looking at the hint again.";
  if (checkpoints.some(({ kind }) => kind === "approach"))
    return "Turn one assumption in your approach into a test with a predicted result.";
  return "Before writing code in your next round, explain your approach and predict the result of one edge case.";
}
