import type { TranscriptMessage } from "../voice/types";

const topics = [
  [
    "Reasoning",
    /\b(because|instead of|approach|strategy|so that|invariant)\b/i,
    "Explain why your approach works using one small input.",
  ],
  [
    "Testing",
    /\b(test(s|ing)?|edge case|empty|duplicate(s)?|boundary|invalid input)\b/i,
    "Pick a boundary case and predict the output before tracing the code.",
  ],
  [
    "Complexity",
    /\b(complexity|linear|quadratic|constant (time|space)|big o|logarithmic|o\s*\()/i,
    "Define n, then explain the runtime and extra space separately.",
  ],
] as const;

export function recap(transcript: readonly TranscriptMessage[], start: number) {
  const turns = transcript.filter((m) => m.role === "user" && m.text.trim());
  const moments = topics
    .flatMap(([label, pattern]) => {
      const turn = turns.find((m) => pattern.test(m.text));
      if (!turn) return [];
      const index = turn.text.search(pattern);
      const left = Math.max(0, index - 65);
      const excerpt =
        (left ? "…" : "") +
        turn.text.slice(left, left + 180) +
        (turn.text.length > left + 180 ? "…" : "");
      const seconds = Math.max(0, Math.floor((turn.timestamp - start) / 1000));
      return [{ label, excerpt, seconds }];
    })
    .sort((a, b) => a.seconds - b.seconds);
  const missing = topics.find(
    ([label]) => !moments.some((m) => m.label === label),
  );
  return {
    turns: turns.length,
    moments,
    exercise:
      missing?.[2] ??
      "Explain a different solution and compare its tradeoffs in 60 seconds.",
  };
}
