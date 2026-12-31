"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { loadPlan, type PrepSession } from "@/lib/prep/session";
import { schedule } from "@/lib/prep/plan";
import { configSchema } from "@/lib/interview/config";
import { parseCustomQuestions } from "@/lib/interview/custom";
import type { PublicQuestion } from "@/lib/interview/questions";
import ResumeSetup from "./ResumeSetup";
import PracticeLab from "./PracticeLab";
import Interviewer from "./Interviewer";

export default function PrepRoom({
  slot,
  exercises,
}: {
  slot: string;
  exercises: PublicQuestion[];
}) {
  const [plan, setPlan] = useState<PrepSession | null>();
  useEffect(() => {
    const stored = loadPlan();
    queueMicrotask(() => setPlan(stored));
  }, []);
  if (plan === undefined)
    return <main className="shell">Opening practice…</main>;
  const extra = /^extra-(\d+)$/.exec(slot);
  const round =
    plan &&
    (extra
      ? {
          index: Number(extra[1]),
          minutes: Math.min(plan.minutes, 45),
          task: plan.drills[Number(extra[1])]?.task,
        }
      : schedule(plan.drills, plan.days, plan.minutes)
          .flat()
          .find((r) => r.id === slot));
  if (!round || !plan || !plan.drills[round.index])
    return (
      <main className="shell">
        <p>This practice session needs a plan in this tab.</p>
        <Link href="/#prep">Return to prep →</Link>
      </main>
    );
  const drill = plan.drills[round.index];
  if (drill.format === "resume-grill")
    return (
      <ResumeSetup
        prepSlot={slot}
        minutes={round.minutes}
        guide={plan.guide}
        check={drill.check}
      />
    );
  if (drill.format === "sql" || drill.format === "workshop")
    return (
      <PracticeLab
        drill={drill}
        task={round.task}
        minutes={round.minutes}
        slot={slot}
        plan={plan}
      />
    );
  const exercise = exercises.find((q) => q.id === drill.exercise);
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
      prepSlot={slot}
      prepTask={round.task}
      prepCheck={drill.check}
      prepFollowUp={drill.followUp}
      initialQuestion={exercise ?? { ...question, title: drill.title }}
      initialTotal={1}
      initialSeen={[exercise?.id ?? question.id]}
    />
  );
}
