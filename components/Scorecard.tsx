"use client";
import { useEffect, useMemo, useState } from "react";
import { progressStore, type ProgressStore } from "@/lib/browser/progress";
import {
  ratingLabels,
  sessionRecord,
  type SessionInput,
} from "@/lib/interview/progress";
import { describe } from "@/lib/interview/diagram";
import type { Feedback, SessionRecord } from "@/lib/interview/progress";
import FeedbackCard from "./Feedback";
import s from "./Progress.module.css";

export default function Scorecard({
  session,
  speech,
  onReady,
  reflection,
}: {
  session: SessionInput;
  speech: string;
  onReady: (ready: boolean) => void;
  reflection: string;
}) {
  const [store, setStore] = useState<ProgressStore>();
  const [ratings, rate] = useState<number[]>([]);
  const [details, include] = useState(false);
  const [saved, setSaved] = useState<ReturnType<typeof sessionRecord>>();
  const [error, setError] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [retry, setRetry] = useState(0);
  async function evaluate() {
    setBusy(true);
    setNotice("");
    const summary = sessionRecord(session, [], "", false);
    const evidence = JSON.stringify({
      format: session.format,
      level: session.level,
      rubric: summary.prompts,
      candidateSpeech: speech.slice(-5000),
      answers: session.answers.map((a, i) => ({
        prompt: a.prompt.slice(0, 2000),
        notes: a.notes.slice(0, 3500),
        draft: a.code.slice(0, 7000),
        diagram: a.diagram ? describe(a.diagram) : undefined,
        tests: summary.questions[i].runs.at(-1),
        changedAfterRun: summary.questions[i].stale,
      })),
    }).slice(0, 24000);
    try {
      const response = await fetch("/api/evaluation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ evidence }),
      });
      const data = await response.json();
      if (!response.ok) {
        setNotice(
          data?.error ||
            "Feedback is unavailable. You can still complete your self-rating.",
        );
        return;
      }
      setFeedback(data);
    } catch {
      setNotice("Feedback is unavailable. Please try again later.");
    } finally {
      setBusy(false);
    }
  }
  const resume = session.format === "resume-grill";
  const text = details ? reflection : "";
  const record = useMemo<SessionRecord>(
    () => ({
      ...sessionRecord(session, ratings, text, details),
      feedback: resume && !details ? undefined : feedback,
    }),
    [session, ratings, text, details, feedback, resume],
  );
  useEffect(() => {
    let active = true;
    progressStore()
      .then((db) => {
        if (active) setStore(db);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!store) return;
    let active = true;
    const timer = setTimeout(
      () => {
        void store
          .save(record)
          .then(() => {
            if (active) {
              setSaved(record);
              setError(false);
            }
          })
          .catch(() => {
            if (active) setError(true);
          });
      },
      store.cloud && text ? 400 : 0,
    );
    return () => {
      clearTimeout(timer);
      active = false;
    };
  }, [store, record, retry, text]);
  useEffect(() => {
    onReady(error || saved === record);
  }, [onReady, error, saved, record]);
  return (
    <div className={s.scorecard}>
      {record.tests !== null && (
        <p>
          <b>{record.tests}%</b> · {record.passed}/{record.total} visible tests
          passed on final drafts
        </p>
      )}
      {record.questions.some((q) => q.language && !q.total) && (
        <p>
          Drafts without a completed run on the final code are excluded from the
          test score.
        </p>
      )}
      {feedback ? (
        <FeedbackCard value={feedback} />
      ) : (
        store?.evaluation && (
          <div className={s.choices}>
            <small>
              AI feedback uses one assistant request. It sends question
              excerpts, notes, final code, diagram descriptions, test summaries
              and your captured answers to OpenAI.{" "}
              {resume
                ? "Save detailed history to keep feedback."
                : "Feedback is saved with this session."}
            </small>
            <button disabled={busy} onClick={evaluate}>
              {busy ? "Reviewing…" : "Get AI feedback"}
            </button>
            {notice && <p role="alert">{notice}</p>}
          </div>
        )
      )}
      <h3>Self-rating {record.self !== null && " · " + record.self + "%"}</h3>
      <small>
        Rate each answer from 0 to 2 points. Your percentage appears when all
        prompts are rated.
      </small>
      {record.prompts.map((prompt, i) => (
        <fieldset key={prompt}>
          <legend>{prompt}</legend>
          <div className={s.choices}>
            {ratingLabels.map((label, n) => (
              <button
                key={label}
                type="button"
                aria-pressed={ratings[i] === n}
                onClick={() => {
                  const next = ratings.slice();
                  next[i] = n;
                  rate(next);
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      <label>
        <input
          type="checkbox"
          disabled={!store}
          checked={details}
          onChange={(e) => include(e.target.checked)}
        />{" "}
        {resume
          ? "Also keep my selected experiences, notes, reflection and feedback"
          : "Also keep my notes, reflection, code, test details, custom prompts and diagrams"}{" "}
        {store
          ? store.cloud
            ? "on my account"
            : "in this browser"
          : "with this session"}
      </label>
      <small role="status">
        {error
          ? "Couldn’t save progress. Download your session below to keep a copy."
          : saved === record
            ? (details ? "Session and work saved" : "Summary saved") +
              (store?.cloud ? " to your account." : " in this browser.")
            : "Saving progress…"}{" "}
        {store?.guest && "Guest history is shared by guests in this browser."}
      </small>
      {error && store && (
        <button
          className="secondary"
          onClick={() => {
            setError(false);
            setRetry((n) => n + 1);
          }}
        >
          Retry save
        </button>
      )}
    </div>
  );
}
