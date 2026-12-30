"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { sqlCases, sqlCase } from "@/lib/prep/sql";
import { savePlan, type PrepSession } from "@/lib/prep/session";
import type { Drill } from "@/lib/prep/plan";
import styles from "./Prep.module.css";
import guide from "./Guide.module.css";
type Result = {
  columns: string[];
  rows: (string | number | null)[][];
  error?: string;
};
function Table({ columns, rows }: Result) {
  return (
    <div className={styles.table}>
      <table>
        <thead>
          <tr>
            {columns.map((c, i) => (
              <th key={i}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((v, j) => (
                <td key={j}>{String(v)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p>No rows returned.</p>}
    </div>
  );
}
export default function PracticeLab({
  plan,
  slot,
  drill,
  minutes,
  task,
}: {
  plan: PrepSession;
  slot: string;
  drill: Drill;
  minutes: number;
  task: string;
}) {
  const router = useRouter();
  const sql = drill.format === "sql";
  const [values, setValues] = useState(plan.drafts?.[slot] ?? []);
  const [remaining, tick] = useState(minutes * 60);
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState("");
  const [result, setResult] = useState<Result>();
  const cancel = useRef<() => void>(() => {});
  const [busy, setBusy] = useState(false);
  const expected = (
    Object.values(sqlCases).find((item) => item.question === drill.question) ??
    sqlCase(drill.evidence)
  ).expected;
  const passed =
    result &&
    !result.error &&
    JSON.stringify(result.rows) === JSON.stringify(expected);
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => tick((t) => Math.max(0, t - 1)), 1000);
    return () => clearInterval(timer);
  }, [running]);
  useEffect(() => () => cancel.current(), []);
  function edit(index: number, value: string) {
    const next = [...values];
    next[index] = value;
    setValues(next);
    if (index === 0) setResult(undefined);
    setNotice(
      savePlan({ ...plan, drafts: { ...plan.drafts, [slot]: next } })
        ? ""
        : "Draft could not be saved. Keep this tab open.",
    );
  }
  function run() {
    setResult(undefined);
    setBusy(true);
    const w = new Worker("/_runner/sql.js");
    let timer = setTimeout(
      () =>
        finish({
          error: "Couldn’t load SQLite. Check your connection and run again.",
          columns: [],
          rows: [],
        }),
      45000,
    );
    cancel.current = () => {
      clearTimeout(timer);
      w.terminate();
    };
    function finish(output: Result) {
      cancel.current();
      setBusy(false);
      setResult(output);
    }
    w.onmessage = (e) => {
      if (e.data.ready) {
        clearTimeout(timer);
        timer = setTimeout(
          () =>
            finish({
              error: "Query took too long. Try a smaller result.",
              columns: [],
              rows: [],
            }),
          6000,
        );
      } else finish(e.data);
    };
    w.onerror = () =>
      finish({
        error: "SQL could not start. Reload and try again.",
        columns: [],
        rows: [],
      });
    w.postMessage(values[0]);
  }
  function complete() {
    if (
      !savePlan({
        ...plan,
        drafts: { ...plan.drafts, [slot]: values },
        done: [...new Set([...plan.done, slot])],
      })
    ) {
      setNotice("Could not update the plan. Check tab storage.");
      return;
    }
    router.push("/#prep");
  }
  const labels = sql
    ? ["Your SQL", "Explain your query", "Answer the follow-up"]
    : /presentation/i.test(drill.title)
      ? [
          "Opening and audience",
          "Key points and supporting evidence",
          "Response to the audience",
        ]
      : /case|market/i.test(drill.title)
        ? [
            "Assumptions and units",
            "Calculation and recommendation",
            "Sensitivity check",
          ]
        : /frontend/i.test(drill.title)
          ? [
              "States and interactions",
              "Implementation sketch",
              "Edge cases and tests",
            ]
          : [
              "Goal and assumptions",
              "Your response or worked example",
              "Answer the follow-up",
            ];
  return (
    <main className={guide.guide}>
      <section className={styles.page}>
        <div className={styles.row}>
          <Link href="/#prep">← Return to prep plan</Link>
          <button disabled={!remaining} onClick={() => setRunning(!running)}>
            {!remaining ? "Time’s up" : running ? "Pause" : "Start timer"} ·{" "}
            {Math.floor(remaining / 60)}:
            {String(remaining % 60).padStart(2, "0")}
          </button>
        </div>
        <h1>{sql ? "SQL lab" : drill.title}</h1>
        <div className={styles.lab}>
          <article className={styles.panel}>
            <small>From your guide</small>
            <blockquote>{drill.evidence}</blockquote>
            <h2>Practice brief</h2>
            <p>{drill.question}</p>
            <p>{task}</p>
            {sql && (
              <>
                <h2>Sample tables</h2>
                <Table
                  columns={["id", "name"]}
                  rows={[
                    [1, "Mina"],
                    [2, "Jo"],
                    [3, "Lee"],
                    [4, "Ari"],
                  ]}
                />
                <small>customers</small>
                <Table
                  columns={["id", "customer_id", "created_at", "amount"]}
                  rows={[
                    [11, 1, "2026-01-03", 50],
                    [12, 1, "2026-01-05", 50],
                    [13, 1, "2026-01-01", 30],
                    [14, 2, "2026-01-04", 70],
                    [15, 3, "2026-01-09", 20],
                    [16, 3, "2026-01-09", 20],
                    [17, 3, "2026-01-09", 20],
                  ]}
                />
                <small>orders</small>
              </>
            )}
          </article>
          <section className={styles.panel}>
            {labels.map((label, i) => (
              <div key={label} className={styles.answer}>
                {i === 2 && <p>{drill.followUp}</p>}
                <label>
                  {label}
                  <textarea
                    maxLength={12000}
                    spellCheck={!sql || i !== 0}
                    value={values[i] ?? ""}
                    disabled={busy && i === 0}
                    onChange={(e) => edit(i, e.target.value)}
                    placeholder={
                      sql && !i ? "SELECT … FROM orders" : label + "…"
                    }
                  />
                </label>
                {sql && i === 0 && (
                  <>
                    <button
                      className={guide.start}
                      onClick={run}
                      disabled={busy || !values[0]?.trim()}
                    >
                      {busy ? "Running…" : "Run query"}
                    </button>
                    {result && (
                      <div role="status">
                        {result.error || (
                          <>
                            <strong>
                              {passed
                                ? "Rows match the target"
                                : "Check the values and order"}
                            </strong>
                            <Table {...result} />
                          </>
                        )}
                      </div>
                    )}
                    <details>
                      <summary>Expected rows</summary>
                      <pre>{expected.map((r) => r.join(" · ")).join("\n")}</pre>
                    </details>
                  </>
                )}
              </div>
            ))}
            <strong>Self-check</strong>
            <p>{drill.check}</p>
            <button
              className={guide.start}
              disabled={!values[0]?.trim() || busy}
              onClick={complete}
            >
              Mark complete and return →
            </button>
            <small>
              {notice ||
                "Draft saved as you type in this tab. Clear the plan to remove it."}
            </small>
          </section>
        </div>
      </section>
    </main>
  );
}
