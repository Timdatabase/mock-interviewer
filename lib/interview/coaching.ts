export { hintSteps, nextPracticeStep } from "../../extension/coaching.mjs";

export interface CoachingCheckpoint {
  kind: "hint" | "test" | "approach";
  label: string;
  detail: string;
}

export const testFollowUp =
  "Ask one follow-up grounded in the test result I shared. If a case failed, ask about its actual versus expected behavior. If the cases passed, ask me to name an important untested case.";
