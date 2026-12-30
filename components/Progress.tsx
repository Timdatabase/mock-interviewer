"use client";
import { useEffect, useState } from "react";
import { progressStore, type ProgressStore } from "@/lib/browser/progress";
import {
  reviewFocus,
  formatNames,
  ratingLabels,
  type SessionRecord,
  type Format,
} from "@/lib/interview/progress";
import { DiagramPreview } from "./DesignBoard";
import FeedbackCard from "./Feedback";
import s from "./Progress.module.css";

const time = (seconds: number) =>
  Math.floor(seconds / 60) + "m " + (seconds % 60) + "s";
const date = (n: number) =>
  new Date(n).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
function Detail({ row, remove }: { row: SessionRecord; remove: () => void }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <div className={s.detail}>
      <p>
        {row.level} level · {time(row.seconds)} · {row.hints} hints
      </p>
      {row.questions.map((q, i) => (
        <article key={i}>
          <h3>{q.title}</h3>
          <small>
            {[q.difficulty, q.language].filter(Boolean).join(" · ")}
          </small>
          {q.prompt && <p>{q.prompt}</p>}
          {q.stale && (
            <p>The draft changed after the last run. Its result is excluded.</p>
          )}
          {q.runs.map((run, index) => (
            <details
              key={index}
              open={
                index === q.runs.length - 1 &&
                !!(run.failures.length || run.error)
              }
            >
              <summary>
                Run {index + 1} · {run.language} ·{" "}
                {run.error
                  ? "Stopped"
                  : run.passed + "/" + run.total + " passed"}
              </summary>
              {run.error && <pre>{run.error}</pre>}
              {run.failures.map((f, j) => (
                <div className={s.failure} key={j}>
                  <strong>Failed · {f.name}</strong>
                  {f.input && (
                    <pre>
                      Input {f.input}
                      {"\n"}Expected {f.expected}
                      {"\n"}Actual {f.actual}
                    </pre>
                  )}
                </div>
              ))}
              {run.code && <pre>{run.code}</pre>}
            </details>
          ))}
          {q.work?.notes && <p>{q.work.notes}</p>}
          {!!q.work?.diagram?.length && (
            <DiagramPreview items={q.work.diagram} />
          )}
          {q.work?.code && (
            <details>
              <summary>Final draft</summary>
              <pre>{q.work.code}</pre>
            </details>
          )}
          {q.id && (
            <a
              href={
                "/interview?" +
                new URLSearchParams({
                  interviewType: row.format,
                  difficulty: row.level,
                  pick: "1",
                  retry: q.id,
                })
              }
            >
              Retry this question ↗
            </a>
          )}
        </article>
      ))}
      {row.ratings.some((n) => typeof n === "number") && (
        <>
          <h3>Self-review</h3>
          {row.prompts.map((p, i) => (
            <p key={p}>
              <strong>{ratingLabels[row.ratings[i]] ?? "Unrated"} · </strong>
              {p}
            </p>
          ))}
        </>
      )}
      {row.feedback && <FeedbackCard value={row.feedback} />}
      {row.reflection && (
        <>
          <h3>Next steps</h3>
          <p>{row.reflection}</p>
        </>
      )}
      {!row.details && (
        <p>
          Only the summary was saved. Choose to keep your work during reflection
          for a detailed review.
        </p>
      )}
      {confirm ? (
        <div className={s.choices}>
          <button onClick={remove}>Confirm deletion</button>
          <button onClick={() => setConfirm(false)}>Cancel</button>
        </div>
      ) : (
        <button onClick={() => setConfirm(true)}>Delete session</button>
      )}
    </div>
  );
}

export default function Progress() {
  const [store, setStore] = useState<ProgressStore>();
  const [rows, setRows] = useState<SessionRecord[]>([]);
  const [error, setError] = useState("");
  const [filter, select] = useState<Format | "">("");
  const [metric, choose] = useState<"self" | "tests">("self");
  const [expanded, expand] = useState("");
  useEffect(() => {
    let active = true;
    progressStore()
      .then(async (db) => {
        const list = await db.list();
        if (!active) return;
        setStore(db);
        setRows(list);
        if (
          list.find((r) => r.tests !== null || r.self !== null)?.tests != null
        )
          choose("tests");
      })
      .catch(() => {
        if (active)
          setError(
            "Couldn’t open history. Check your connection and browser storage, then reload.",
          );
      });
    return () => {
      active = false;
    };
  }, []);
  const visible = rows.filter((r) => !filter || r.format === filter);
  const focus = reviewFocus(visible, metric);
  function showSession(id: string) {
    expand(id);
    requestAnimationFrame(() =>
      document.getElementById(id)?.scrollIntoView({ block: "start" }),
    );
  }
  const scored = visible.filter((r) => r[metric] !== null);
  const [latest, previous] = scored;
  const delta = previous ? latest[metric]! - previous[metric]! : null;
  const chart = scored.slice(0, 12).reverse();
  async function remove(id: string) {
    if (!store) return;
    try {
      await store.remove(id);
      setRows((old) => old.filter((r) => r.id !== id));
      expand("");
      setError("");
    } catch {
      setError("Couldn’t delete this session. Please try again.");
    }
  }
  return (
    <section className={s.history}>
      <div className={s.heading}>
        <h1>Your progress</h1>
        <select
          aria-label="Interview format"
          value={filter}
          onChange={(e) => select(e.target.value as Format | "")}
        >
          <option value="">All formats</option>
          {Object.entries(formatNames).map(([k, label]) => (
            <option value={k} key={k}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <p>
        {store?.cloud
          ? "Your history syncs across devices signed in to this account."
          : "New sessions are saved in this browser when you end and review."}{" "}
        {store?.guest &&
          "Anyone using this browser as a guest can see guest history."}
      </p>
      {error && <p role="alert">{error}</p>}
      {!store && !error && <p>Loading history…</p>}
      {store &&
        (!visible.length ? (
          <div className={s.panel}>
            <h2>No sessions yet</h2>
            <p>
              Finish a round to track your test results, rate your answers and
              revisit mistakes.
            </p>
            <a href={"#" + filter}>Start practicing ↗</a>
          </div>
        ) : (
          <>
            <section className={s.panel}>
              <div className={s.heading}>
                <h2>Score trend</h2>
                <div className={s.choices}>
                  <button
                    aria-pressed={metric === "self"}
                    onClick={() => choose("self")}
                  >
                    Self-rating
                  </button>
                  <button
                    aria-pressed={metric === "tests"}
                    onClick={() => choose("tests")}
                  >
                    Visible tests
                  </button>
                </div>
              </div>
              <div className={s.metrics}>
                <div>
                  Sessions<b>{visible.length}</b>
                </div>
                <div>
                  Time practiced
                  <b>{time(visible.reduce((sum, r) => sum + r.seconds, 0))}</b>
                </div>
                <div>
                  Latest score<b>{latest ? latest[metric] + "%" : "—"}</b>
                </div>
                <div>
                  Change
                  <b>
                    {delta === null
                      ? "—"
                      : (delta > 0 ? "+" : "") + delta + " pts"}
                  </b>
                </div>
              </div>
              {chart.length > 0 && (
                <div
                  className={s.chart}
                  aria-label="Recent scores, oldest first"
                >
                  {chart.map((r) => (
                    <button
                      key={r.id}
                      title={date(r.date)}
                      aria-label={date(r.date) + " · " + r[metric] + "%"}
                      aria-pressed={expanded === r.id}
                      onClick={() => showSession(r.id)}
                    >
                      <span>{r[metric]}%</span>
                      <i style={{ height: Math.max(3, r[metric]!) + "px" }} />
                      <small>
                        {new Date(r.date).toLocaleDateString(undefined, {
                          month: "numeric",
                          day: "numeric",
                        })}
                      </small>
                    </button>
                  ))}
                </div>
              )}
              <p>
                {metric === "self"
                  ? "Complete every reflection rating to get a self-score."
                  : "Pass rate across visible cases on tested final drafts, including custom tests."}{" "}
                {chart.length > 0 && "Select a bar to review that session."}{" "}
                {previous &&
                  "Change compares the two latest scored sessions in this view."}
              </p>
            </section>
            {focus && (
              <button className={s.focus} onClick={() => showSession(focus.id)}>
                <strong>Review next ↗</strong>
                <span>{focus.text}</span>
              </button>
            )}
            <h2>Session history</h2>
            {visible.map((r) => (
              <div key={r.id} id={r.id} className={s.row}>
                <button
                  className={s.entry}
                  aria-expanded={expanded === r.id}
                  onClick={() => expand(expanded === r.id ? "" : r.id)}
                >
                  <span>
                    <small>
                      {formatNames[r.format]} · {date(r.date)}
                    </small>
                    <strong>
                      {r.questions[0]?.title || "Practice session"}{" "}
                      {r.questions.length > 1 &&
                        " +" + (r.questions.length - 1)}
                    </strong>
                  </span>
                  <span>
                    Self-rating{" "}
                    <strong>{r.self === null ? "—" : r.self + "%"}</strong>
                  </span>
                  <span>
                    Tests{" "}
                    <strong>
                      {r.tests === null ? "—" : r.passed + "/" + r.total}
                    </strong>
                  </span>
                  <span>{expanded === r.id ? "−" : "+"}</span>
                </button>
                {store.cloud && store.localOnly.has(r.id) && (
                  <div className={s.detail}>
                    <p>This session is only in this browser.</p>
                    <button
                      onClick={async () => {
                        try {
                          await store.upload(r);
                          setRows((old) => [...old]);
                          setError("");
                        } catch {
                          setError(
                            "Couldn’t move this session to your account.",
                          );
                        }
                      }}
                    >
                      Move saved session{r.details ? " and detailed work" : ""}{" "}
                      to account
                    </button>
                  </div>
                )}
                {expanded === r.id && (
                  <Detail row={r} remove={() => remove(r.id)} />
                )}
              </div>
            ))}
          </>
        ))}
    </section>
  );
}
