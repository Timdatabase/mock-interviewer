"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { loadPlan, type PrepSession } from "@/lib/prep/session";
import { schedule } from "@/lib/prep/plan";
import { configSchema } from "@/lib/interview/config";
import { parseCustomQuestions } from "@/lib/interview/custom";
import Interviewer from "./Interviewer";

export default function PrepRoom({ slot }: { slot: string }) {
  const [plan, setPlan] = useState<PrepSession | null>();
  useEffect(() => {
    const stored = loadPlan();
    queueMicrotask(() => setPlan(stored));
  }, []);
  if (plan === undefined)
    return <main className="shell">Opening practice…</main>;
  const round =
    plan && schedule(plan.drills, plan.days, plan.minutes).flat()[Number(slot)];
  if (!round || !plan)
    return (
      <main className="shell">
        <p>This practice session needs a plan in this tab.</p>
        <Link href="/#prep">Return to prep →</Link>
      </main>
    );
  const drill = plan.drills[round.index];
  const config = configSchema.parse({
    interviewType: drill.format,
    duration: Math.min(round.minutes, 90),
  });
  const [question] = parseCustomQuestions(
    drill.question.replace(/^\s*---\s*$/gm, "—"),
    "prep-" + slot,
  );
  return (
    <Interviewer
      config={config}
      prepFollowUp={drill.followUp}
      initialQuestion={{ ...question, title: drill.title }}
      initialTotal={1}
      initialSeen={[question.id]}
    />
  );
}
