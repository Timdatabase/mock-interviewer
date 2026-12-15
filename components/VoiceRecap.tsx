import { useState } from "react";
import type { TranscriptMessage } from "@/lib/voice/types";
import { recap } from "@/lib/interview/recap";
import styles from "./PracticeCompanion.module.css";

function clock(seconds: number) {
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

export default function VoiceRecap({
  title,
  transcript,
  start,
  elapsed,
  restart,
}: {
  title: string;
  transcript: TranscriptMessage[];
  start: number;
  elapsed: number;
  restart: () => void;
}) {
  const { turns, moments, exercise } = recap(transcript, start);
  const [saved, setSaved] = useState("");
  async function save() {
    try {
      const account = await (
        await fetch("/auth/status", { cache: "no-store" })
      ).json();
      const key = historyKey(account);
      const previous = readHistory(key);
      const item = { title, exercise, elapsed, start };
      localStorage.setItem(
        key,
        JSON.stringify(
          [item, ...previous.filter((r) => r.start !== start)].slice(0, 20),
        ),
      );
      setSaved("Saved on this browser.");
    } catch {
      setSaved("Couldn’t save. Check sign-in and browser storage.");
    }
  }
  return (
    <>
      <small>
        Session review · {clock(elapsed)} · {turns}{" "}
        {turns === 1 ? "response" : "responses"}
      </small>
      <h1>{title}</h1>
      {moments.length ? (
        <section className={styles.moments}>
          <h2>In your words</h2>
          <small>Matched by keyword. Check the transcript for accuracy.</small>
          {moments.map((m) => (
            <blockquote key={m.label}>
              <strong>
                {clock(m.seconds)} · {m.label}
              </strong>
              <p>“{m.excerpt}”</p>
            </blockquote>
          ))}
        </section>
      ) : (
        <p>
          {turns
            ? "No clear examples of reasoning, tests or complexity were detected."
            : "No spoken answers were captured. Check your microphone before trying again."}
        </p>
      )}
      {turns > 0 && (
        <>
          <h2>Try next</h2>
          <p>{exercise}</p>
        </>
      )}
      <div className={styles.tools}>
        <button className={styles.action} onClick={restart}>
          Practice again
        </button>
        {turns > 0 && <button onClick={save}>Save summary</button>}
        <button onClick={() => window.close()}>Close</button>
      </div>
      {turns > 0 && (
        <small role="status">
          {saved ||
            "Save the problem, time and exercise on this browser. Quotes stay out of history."}
        </small>
      )}
    </>
  );
}

type Summary = {
  title: string;
  exercise: string;
  elapsed: number;
  start: number;
};
function historyKey(account: { state: string; id?: string }) {
  if (account.state === "local") return "signal.reviews.local";
  if (account.state === "member" && account.id)
    return "signal.reviews." + account.id;
  throw Error("Account unavailable");
}
function readHistory(key: string): Summary[] {
  const rows = JSON.parse(localStorage.getItem(key) ?? "[]");
  if (!Array.isArray(rows)) return [];
  return rows.filter(
    (r) =>
      r &&
      typeof r.title === "string" &&
      typeof r.exercise === "string" &&
      Number.isFinite(r.start) &&
      Number.isFinite(r.elapsed),
  );
}

export function PastSessions() {
  const [rows, setRows] = useState<Summary[]>([]);
  const [error, setError] = useState("");
  async function load(remove?: number) {
    try {
      const key = historyKey(
        await (await fetch("/auth/status", { cache: "no-store" })).json(),
      );
      const items = readHistory(key).filter((r) => r.start !== remove);
      if (remove !== undefined)
        localStorage.setItem(key, JSON.stringify(items));
      setRows(items);
      setError("");
    } catch {
      setRows([]);
      setError("Sign in and allow browser storage to view saved sessions.");
    }
  }
  return (
    <details
      className={styles.moments}
      onToggle={(e) => {
        if (e.currentTarget.open) void load();
      }}
    >
      <summary>Saved on this browser</summary>
      {error || (!rows.length && <p>No saved sessions yet.</p>)}
      {rows.map((r) => (
        <article key={r.start}>
          <strong>
            {r.title} · {clock(r.elapsed)}
          </strong>
          <p>
            {new Date(r.start).toLocaleDateString()} · {r.exercise}
          </p>
          <button onClick={() => load(r.start)}>Remove</button>
        </article>
      ))}
    </details>
  );
}
