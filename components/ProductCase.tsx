"use client";
import { useState, useRef } from "react";
import { ArrowRight, Check, ChevronDown, MessageCircle } from "lucide-react";
import { productPrompts, productSteps } from "@/lib/interview/product";
import type { PublicQuestion } from "@/lib/interview/questions";
import { resumeSteps, type ResumeRound } from "@/lib/interview/resume";
import css from "./ProductCase.module.css";

export default function ProductCase({
  resume,
  advance,
  question,
  phase,
  select,
  values,
  change,
  followUp,
  onDiscuss,
  connected,
}: {
  resume?: ResumeRound;
  advance?: React.ReactNode;
  question: PublicQuestion;
  phase: number;
  select: (index: number) => void;
  values: string[];
  change: (v: string[]) => void;
  followUp: string;
  onDiscuss: () => void;
  connected: boolean;
}) {
  const [reveal, setReveal] = useState(false);
  const responseField = useRef<HTMLTextAreaElement>(null);
  function revealFollowUp() {
    setReveal(true);
    requestAnimationFrame(() => responseField.current?.focus());
  }
  const labels = resume ? resumeSteps : productSteps;
  const prompts = resume?.prompts ?? productPrompts(question.productTopic);
  function field(i: number, title: string, prompt: string) {
    return (
      <label className={css.field}>
        <span>{prompt}</span>
        <textarea
          ref={i === 4 ? responseField : undefined}
          aria-label={title}
          rows={i === 4 ? 3 : 5}
          maxLength={2200}
          value={values[i] ?? ""}
          onChange={(event) => {
            const copy = values.slice();
            copy[i] = event.target.value;
            change(copy);
          }}
          placeholder={
            i === 4 && !resume
              ? "How does this change your recommendation?"
              : "Write your reasoning here…"
          }
        />
      </label>
    );
  }
  return (
    <section
      aria-label={resume ? "Resume Grill workspace" : "Product case workspace"}
      className={"coding-panel " + css.panel}
    >
      <div className={css.scroll}>
        <div className={css.heading}>
          <h2>{resume ? "Your interview" : "Your recommendation"}</h2>
          <span>{values.slice(0, 4).filter((v) => v.trim()).length} / 4</span>
        </div>
        {resume && !connected && (
          <button className="secondary" onClick={onDiscuss}>
            Open Sam chat or voice ↗
          </button>
        )}
        <div className={css.mobile}>
          <strong>{question.title}</strong>
          <p style={resume ? { whiteSpace: "pre-line" } : undefined}>
            {question.question}
          </p>
          {advance}
          {question.constraints.map((c) => (
            <p key={c}>{c}</p>
          ))}
        </div>
        <div className={css.steps}>
          {labels.map((title, i) => (
            <div className={css.step} data-current={phase === i} key={title}>
              <button
                className={css.toggle}
                onClick={() => select(i)}
                aria-expanded={phase === i}
              >
                <span>{values[i]?.trim() ? <Check size={15} /> : i + 1}</span>
                {title}
                <ChevronDown size={17} />
              </button>
              {phase === i && (
                <div className={css.content}>
                  {field(i, title, prompts[i])}
                  <button
                    className={css.next}
                    onClick={() => (i === 3 ? revealFollowUp() : select(i + 1))}
                  >
                    {i === 3 ? "Reveal follow-up" : labels[i + 1]}{" "}
                    <ArrowRight size={15} />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
        <div className={css.probe}>
          <button
            aria-expanded={reveal}
            onClick={() => (reveal ? setReveal(false) : revealFollowUp())}
          >
            <MessageCircle size={17} />
            {reveal ? "Hide follow-up" : "Try a follow-up"}
            <ChevronDown size={16} />
          </button>
          {reveal && field(4, "Follow-up response", followUp)}
        </div>
        <div className={css.foot}>
          <span>
            {resume
              ? "Answer in writing or talk with Sam."
              : "Responses stay in your session record."}
          </span>
          <button onClick={onDiscuss}>
            {connected && values.some((v) => v.trim())
              ? "Send to Sam"
              : "Open Sam"}{" "}
            ↗
          </button>
        </div>
      </div>
    </section>
  );
}
