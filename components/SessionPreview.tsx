"use client";

import { useState } from "react";
import styles from "./Guide.module.css";
import { isCodingInterview, type SessionConfig } from "@/lib/interview/config";

const samples = {
  "resume-grill": {
    title: "Explore a role or project",
    prompts: [
      "You reduced API latency by 40%. What did you personally change?",
      "How did you measure that improvement under comparable loads?",
      "What tradeoff did you accept when adding Redis?",
    ],
  },
  "product-sense": {
    title: "Help neighbors borrow tools",
    prompts: [
      "A neighborhood app wants to help people borrow tools. Whose problem would you solve first?",
      "You can build a searchable catalog or a way to request a tool. Which would you test first?",
      "Requests doubled but completed loans stayed flat. What would you investigate?",
    ],
  },
  debugging: {
    title: "Missing deals",
    prompts: [
      "Every item at or below budget should appear. Which input reproduces the problem?",
      "Trace that input through the filter. Where does the result diverge?",
      "How would you test the fix with a budget of zero?",
    ],
  },
  technical: {
    title: "Find a pair within budget",
    prompts: [
      "What would you clarify before writing code?",
      "How would a hash map change your approach?",
      "Which edge case would you test first, and why?",
    ],
  },
  "ai-assisted": {
    title: "Repair a paginated API",
    prompts: [
      "What should happen when the API returns an empty page?",
      "What would you delegate to your coding partner?",
      "How will you verify the change before accepting it?",
    ],
  },
  behavioral: {
    title: "A decision you owned",
    prompts: [
      "Tell me about a difficult decision you took ownership of.",
      "What did you personally do, and what alternatives did you consider?",
      "What changed as a result? What would you do differently?",
    ],
  },
  "system-design": {
    title: "Design a notification service",
    prompts: [
      "Which requirements would you clarify first?",
      "How would you handle a sudden spike in notifications?",
      "Where could this design fail, and how would you recover?",
    ],
  },
};
const snippets = {
  Python: "def solve(prices, budget):\n    # Explain your approach.\n    pass",
  JavaScript:
    "function solve(prices, budget) {\n  // Explain your approach.\n  return [];\n}",
  TypeScript:
    "function solve(prices: number[], budget: number): number[] {\n  // Explain your approach.\n  return [];\n}",
};
const faulty = {
  Python:
    "def solve(prices, budget):\n    return [p for p in prices if p < budget]",
  JavaScript:
    "function solve(prices, budget) {\n  return prices.filter(p => p < budget);\n}",
  TypeScript:
    "function solve(prices: number[], budget: number) {\n  return prices.filter(p => p < budget);\n}",
};
const pagination = {
  Python:
    "def solve(pages):\n    # Collect every page, including after gaps.\n    pass",
  JavaScript:
    "function solve(pages) {\n  // Collect every page, including after gaps.\n  return [];\n}",
  TypeScript:
    "function solve(pages: number[][]): number[] {\n  // Collect every page, including after gaps.\n  return [];\n}",
};

export default function SessionPreview({
  type,
}: {
  type: SessionConfig["interviewType"];
}) {
  const [step, setStep] = useState(0);
  const [language, setLanguage] = useState<keyof typeof snippets>("Python");
  const sample = samples[type];
  return (
    <section
      className={styles.transcript}
      aria-label="Interactive interview preview"
    >
      <h2>{sample.title}</h2>
      <div
        className={styles.choices}
        role="group"
        aria-label="Preview interview phase"
      >
        {["Clarify", "Explore", "Reflect"].map((label, index) => (
          <button
            type="button"
            key={label}
            aria-pressed={step === index}
            onClick={() => setStep(index)}
          >
            {label}
          </button>
        ))}
      </div>
      <blockquote aria-live="polite">
        “{sample.prompts[step]}”<cite>Sam, interviewer</cite>
      </blockquote>
      <button
        className={styles.back}
        type="button"
        onClick={() => setStep((step + 1) % 3)}
      >
        {step === 2 ? "Start again ↺" : "Next question →"}
      </button>
      {isCodingInterview(type) ? (
        <>
          <label>
            Sample code
            <select
              value={language}
              onChange={(event) =>
                setLanguage(event.target.value as keyof typeof snippets)
              }
            >
              {Object.keys(snippets).map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <pre>
            {
              (type === "ai-assisted"
                ? pagination
                : type === "debugging"
                  ? faulty
                  : snippets)[language]
            }
          </pre>
        </>
      ) : (
        <p>
          {type === "product-sense"
            ? "Choose a user, defend a first release and explain how you’d measure success."
            : type === "resume-grill"
              ? "Choose an experience, explain your contribution and defend your evidence."
              : type === "behavioral"
                ? "Describe the situation, your decision and the result."
                : "Consider requirements, data flow and failure recovery."}
        </p>
      )}
    </section>
  );
}
