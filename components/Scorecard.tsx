"use client";
import { useEffect, useMemo, useState } from "react";
import { progressStore, type ProgressStore } from "@/lib/browser/progress";
import {
  ratingLabels,
  sessionRecord,
  type SessionInput,
} from "@/lib/interview/progress";
import s from "./Progress.module.css";

export default function Scorecard({
  session,
  onReady,
  reflection,
}: {
  session: SessionInput;
  onReady: (ready: boolean) => void;
  reflection: string;
}) {
  const [store, setStore] = useState<ProgressStore>();
  const [ratings, rate] = useState<number[]>([]);
  const [details, include] = useState(false);
  const [saved, setSaved] = useState<ReturnType<typeof sessionRecord>>();
  const [error, setError] = useState(false);
  const text = details ? reflection : "";
  const record = useMemo(
    () => sessionRecord(session, ratings, text, details),
    [session, ratings, text, details],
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
    store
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
    return () => {
      active = false;
    };
  }, [store, record]);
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
          checked={details}
          onChange={(e) => include(e.target.checked)}
        />{" "}
        Also keep my notes, reflection, code, test details, custom prompts and
        diagrams in Progress
      </label>
      <small role="status">
        {error
          ? "Couldn’t save progress. Download your session below to keep a copy."
          : saved === record
            ? (details ? "Session and work saved" : "Summary saved") +
              " in this browser."
            : "Saving progress…"}{" "}
        {store?.guest && "Guest history is shared by guests in this browser."}
      </small>
    </div>
  );
}
