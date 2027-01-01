import type { SessionConfig } from "./config";
export function buildInterviewOpening(config: SessionConfig) {
  const format =
    config.interviewType === "resume-grill"
      ? "We’ll explore an experience from your résumé. I’ll ask what you personally did, how you know it worked and what you’d change."
      : config.interviewType === "debugging"
        ? "You’ll get a working draft with bugs. Reproduce a failure, explain its cause, then repair or rewrite the function and test your changes."
        : config.interviewType === "product-sense"
          ? "We’ll work through a product case. Talk me through who you’re solving for, what you’d prioritize and how you’d measure the result."
          : config.interviewType === "ai-assisted"
            ? "This is an AI-assisted coding round. You may use Patch, your coding partner, to plan, write, debug, and review code. I’m your interviewer: I’ll ask about your decisions, how you review AI suggestions, and how you verify the result. We’ll clarify the task, delegate useful work, review and test the code, then debrief."
            : config.interviewType === "technical"
              ? "First we’ll clarify the problem, then discuss your approach, write code, and check a few test cases."
              : config.interviewType === "behavioral"
                ? "I’ll ask about your experience, then follow up on your actions, results, and what you learned."
                : "We’ll clarify requirements, sketch a design, and explore tradeoffs and failure cases.";
  return `Hi, I’m Sam, your mock interviewer. We have about ${config.duration} minutes together. ${format} Could you briefly introduce yourself?`;
}
export function buildApproachMessage(notes: string) {
  const approach = notes.trim();
  if (!approach)
    throw new Error("Write your approach before sending it to Sam.");
  return `Here is my approach:\n${approach}\n\nPlease respond to this approach: acknowledge my reasoning briefly. Ask a follow-up only if necessary. Don’t give away the solution.`;
}
