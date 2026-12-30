"use client";
import styles from "./Cases.module.css";
import dynamic from "next/dynamic";
import PaneDivider from "./PaneDivider";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { PublicQuestion } from "@/lib/interview/questions";
import { startRun } from "@/lib/runner/client";
import { parseTests } from "@/lib/runner/tests";
import {
  isCompiled,
  signatures,
  starterFor,
  languages,
  type CodeLanguage,
} from "@/lib/runner/languages";
import type { RunResult } from "@/lib/runner/types";
const CodeEditor = dynamic(() => import("./CodeEditor"), {
  ssr: false,
  loading: () => <div className="editor-loading">Loading your editor…</div>,
});
export interface RunRecord {
  questionId: string;
  language: CodeLanguage;
  code: string;
  result: RunResult;
}
export default function CodeWorkspace({
  debugging,
  question,
  language,
  onLanguageChange,
  code,
  onChange,
  onCursor,
  onRun,
  onAsk,
}: {
  debugging: boolean;
  question: PublicQuestion;
  language: CodeLanguage;
  onLanguageChange: (language: CodeLanguage) => void;
  code: string;
  onChange: (code: string) => void;
  onCursor: (line: number) => void;
  onRun: (run: RunRecord) => void;
  onAsk: () => void;
}) {
  const [consoleOpen, setConsoleOpen] = useState(true);
  const [tab, setTab] = useState<"tests" | "output">("tests");
  const [consoleSize, setConsoleSize] = useState(41);
  const panelElement = useRef<HTMLElement>(null);
  const params =
    question.starterCode
      .match(/function solve\(([^)]*)\)/)?.[1]
      ?.split(",")
      .map((p) => p.trim()) ?? [];
  const initial = () =>
    question.testCases.map((t) => ({
      name: t.name,
      fields: [...t.args, t.expected].map((v) => JSON.stringify(v)),
    }));
  const [tests, setTests] = useState(initial);
  const [selected, select] = useState(0);
  const current = tests[selected];
  function edit(next: typeof tests, index = selected) {
    setTests(next);
    select(index);
    setRun(undefined);
    setError("");
    setTab("tests");
  }
  function fieldName(i: number, n: number) {
    return i === n - 1
      ? "Expected"
      : params[i] && !params[i].startsWith("...")
        ? params[i]
        : "Argument " + (i + 1);
  }
  function parse() {
    if (!tests.length) throw Error("Add a case before running tests.");
    return parseTests(
      JSON.stringify(
        tests.map(({ fields, name }, index) => {
          const args = fields.map((value, i) => {
            try {
              return JSON.parse(value);
            } catch {
              select(index);
              throw Error(
                "Case " +
                  (index + 1) +
                  " · " +
                  fieldName(i, fields.length) +
                  ' needs a value like 2, [1,2] or "hello".',
              );
            }
          });
          return { name, expected: args.pop(), args };
        }),
      ),
    );
  }
  const [cloud, setCloud] = useState(false);
  const compiled = isCompiled(language);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/compile", { signal: controller.signal })
      .then((r) => r.json())
      .then((data) => setCloud(data.enabled === true))
      .catch(() => {});
    return () => controller.abort();
  }, []);
  const [running, setRunning] = useState(false);
  const [run, setRun] = useState<RunRecord>();
  const [error, setError] = useState("");
  const active = useRef<ReturnType<typeof startRun> | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      active.current?.stop();
    };
  }, []);
  async function executeCode() {
    if (active.current || (compiled && !cloud)) return;
    setError("");
    setConsoleOpen(true);
    try {
      setRun(undefined);
      const parsed = parse();
      setRunning(true);
      setTab("output");
      const task = startRun({
        code,
        language,
        questionId: question.id,
        tests: parsed,
      });
      active.current = task;
      const result = await task.result;
      if (!mounted.current) return;
      const record = { questionId: question.id, language, code, result };
      setRun(record);
      select(
        Math.max(
          0,
          result.cases.findIndex((t) => !t.passed),
        ),
      );
      setTab("output");
      onRun(record);
    } catch (failure) {
      setTab("tests");
      setError(
        failure instanceof Error ? failure.message : "Unable to run code.",
      );
    } finally {
      active.current = null;
      if (mounted.current) setRunning(false);
    }
  }
  const [alternates, setAlternates] = useState<
    Partial<Record<CodeLanguage, { rewrite: boolean; other: string }>>
  >({});
  const alternate = alternates[language];
  const rewriting = alternate?.rewrite ?? false;
  const original = debugging ? starterFor(language, question) : "";
  function switchDraft() {
    const signature =
      original.match(/^(?:def|function) solve\(.*$/m)?.[0] ?? "";
    const stub =
      signature + (language === "python" ? "\n    pass\n" : "\n  \n}\n");
    setAlternates({
      ...alternates,
      [language]: { rewrite: !rewriting, other: code },
    });
    onChange(alternate?.other ?? stub);
    onCursor(1);
    setRun(undefined);
    setError("");
    setTab("tests");
  }
  const result = run?.result;
  const item = result?.cases[selected];
  const file = languages.find((l) => l.id === language)?.file;
  const passed = run?.result.cases.filter((test) => test.passed).length ?? 0;
  return (
    <section
      className={`coding-panel ${consoleOpen ? "" : "console-collapsed"}`}
      onKeyDownCapture={(event) => {
        if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
          event.preventDefault();
          void executeCode();
        }
      }}
      ref={panelElement}
      style={{ "--console-size": `${consoleSize}%` } as CSSProperties}
    >
      <div className="code-titlebar">
        <div className="file-tab">
          <span>{file?.split(".").pop()?.toUpperCase()}</span> {file}
        </div>
        <label className="language-select">
          <span className="sr-only">Programming language</span>
          <select
            value={language}
            disabled={running}
            onChange={(event) => {
              setRun(undefined);
              setError("");
              setTab("tests");
              onLanguageChange(event.target.value as CodeLanguage);
            }}
          >
            {languages
              .filter(
                (l) =>
                  !isCompiled(l.id) || Object.hasOwn(signatures, question.id),
              )
              .map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                  {isCompiled(item.id) && !cloud ? " · editor only" : ""}
                </option>
              ))}
          </select>
        </label>
        <div className="editor-actions">
          {running ? (
            <button
              className="stop-button"
              onClick={() => active.current?.stop()}
            >
              ■ Stop
            </button>
          ) : (
            <button
              disabled={compiled && !cloud}
              className="run-button"
              title="Run tests (⌘ / Ctrl + Enter)"
              onClick={executeCode}
            >
              ▶ Run tests
            </button>
          )}
          <button className="discuss-button" disabled={running} onClick={onAsk}>
            Sam chat ↗
          </button>
        </div>
      </div>
      {compiled && (
        <div className={styles.note}>
          {cloud
            ? "Code and cases run in an isolated Vercel sandbox · beta access · 50 runs/day"
            : "Editor only while compilers are offline. Run tests in Python, JavaScript or TypeScript."}
        </div>
      )}
      {debugging && (
        <div className={styles.drafts}>
          <button
            aria-pressed={!rewriting}
            disabled={running}
            onClick={() => rewriting && switchDraft()}
          >
            Repair
          </button>
          <button
            aria-pressed={rewriting}
            disabled={running}
            onClick={() => !rewriting && switchDraft()}
          >
            Rewrite
          </button>
          <details>
            <summary>View original</summary>
            <pre>{original}</pre>
          </details>
        </div>
      )}
      <CodeEditor
        key={debugging ? language + rewriting : "editor"}
        language={language}
        code={code}
        onChange={onChange}
        onCursor={onCursor}
      />
      {consoleOpen && (
        <PaneDivider
          orientation="horizontal"
          label="Resize tests and output"
          value={consoleSize}
          min={15}
          max={45}
          onDrag={(_, y) => {
            const bounds = panelElement.current?.getBoundingClientRect();
            if (bounds)
              setConsoleSize(
                Math.max(
                  15,
                  Math.min(45, ((bounds.bottom - y) / bounds.height) * 100),
                ),
              );
          }}
          onStep={(direction) =>
            setConsoleSize((size) =>
              Math.max(15, Math.min(45, size - direction * 3)),
            )
          }
        />
      )}
      <div className="output-panel">
        <div className="output-tabs">
          <button
            aria-pressed={tab === "tests"}
            onClick={() => {
              setTab("tests");
              setConsoleOpen(true);
            }}
          >
            Test cases
          </button>
          <button
            aria-pressed={tab === "output"}
            onClick={() => {
              setTab("output");
              setConsoleOpen(true);
            }}
          >
            Results{" "}
            {result && !result.error && (
              <span
                className={
                  passed === tests.length ? "success-text" : "failure-text"
                }
              >
                {passed}/{tests.length}
              </span>
            )}
          </button>
          <button
            className="console-toggle"
            aria-expanded={consoleOpen}
            onClick={() => setConsoleOpen(!consoleOpen)}
          >
            {consoleOpen ? "⌄ Hide" : "⌃ Show"}
          </button>
        </div>
        {consoleOpen && (
          <div className={styles.body} key={tab}>
            {error && (
              <p role="alert" className="failure-text">
                {error}
              </p>
            )}
            {tab === "output" && (
              <div role="status">
                {running ? (
                  "Running tests…"
                ) : !result ? (
                  "Run tests to compare your output with each expected value."
                ) : (
                  <>
                    {(run?.code !== code || run.language !== language) && (
                      <p>Solution changed. Run again for current results.</p>
                    )}
                    {result.error ? (
                      <pre className="failure-text">{result.error}</pre>
                    ) : (
                      <strong
                        className={
                          passed === tests.length
                            ? "success-text"
                            : "failure-text"
                        }
                      >
                        {passed} of {tests.length} tests passed ·{" "}
                        {result.durationMs} ms
                      </strong>
                    )}
                  </>
                )}
              </div>
            )}
            {(tab === "tests" || item) && (
              <>
                <div className={styles.row}>
                  {tests.map((t, i) => (
                    <button
                      key={i}
                      title={t.name}
                      aria-pressed={i === selected}
                      onClick={() => select(i)}
                    >
                      {result?.cases[i] && (
                        <span
                          className={
                            result.cases[i].passed
                              ? "success-text"
                              : "failure-text"
                          }
                        >
                          {result.cases[i].passed ? "✓ " : "× "}
                        </span>
                      )}
                      Case {i + 1}
                    </button>
                  ))}
                  {tab === "tests" && !running && (
                    <>
                      {tests.length < 30 && (
                        <button
                          title="Add test case"
                          onClick={() =>
                            edit(
                              [
                                ...tests,
                                {
                                  name: "Custom",
                                  fields: current
                                    ? [...current.fields]
                                    : ["", ""],
                                },
                              ],
                              tests.length,
                            )
                          }
                        >
                          + {tests.length ? "" : "Add case"}
                        </button>
                      )}
                      {current && selected >= question.testCases.length && (
                        <button
                          onClick={() =>
                            edit(
                              tests.filter((_, i) => i !== selected),
                              Math.max(0, selected - 1),
                            )
                          }
                        >
                          Remove
                        </button>
                      )}
                      {JSON.stringify(initial()) !== JSON.stringify(tests) && (
                        <button onClick={() => edit(initial(), 0)}>
                          Reset
                        </button>
                      )}
                    </>
                  )}
                </div>
                {current && (
                  <>
                    {debugging &&
                      tab === "tests" &&
                      selected < question.testCases.length && (
                        <p>{current.name} · Use + to edit a copy.</p>
                      )}
                    <div className={styles.fields}>
                      {current.fields.map((v, i) => (
                        <label key={i}>
                          {fieldName(i, current.fields.length)}
                          {tab === "tests" ? (
                            <input
                              value={v}
                              readOnly={
                                debugging &&
                                selected < question.testCases.length
                              }
                              spellCheck={false}
                              maxLength={50000}
                              disabled={running}
                              onChange={(e) =>
                                edit(
                                  tests.map((t, j) =>
                                    j !== selected
                                      ? t
                                      : {
                                          ...t,
                                          fields: t.fields.map((x, k) =>
                                            i === k ? e.target.value : x,
                                          ),
                                        },
                                  ),
                                )
                              }
                            />
                          ) : (
                            <pre>{v}</pre>
                          )}
                        </label>
                      ))}
                      {item && tab === "output" && (
                        <label>
                          Your output
                          <pre
                            className={
                              item.passed ? "success-text" : "failure-text"
                            }
                          >
                            {item.error ||
                              JSON.stringify(item.actual) ||
                              "undefined"}
                          </pre>
                        </label>
                      )}
                    </div>
                    {!question.testCases.length &&
                      tab === "tests" &&
                      !running && (
                        <div className={styles.row}>
                          {[1, -1].map((d) => (
                            <button
                              key={d}
                              disabled={d < 0 && current.fields.length === 1}
                              onClick={() => {
                                const fields = current.fields.slice();
                                if (d > 0) fields.splice(-1, 0, "");
                                else fields.splice(-2, 1);
                                edit(
                                  tests.map((t, i) =>
                                    i === selected ? { ...t, fields } : t,
                                  ),
                                );
                              }}
                            >
                              {d > 0 ? "+" : "−"} argument
                            </button>
                          ))}
                        </div>
                      )}
                  </>
                )}
              </>
            )}
            {tab === "output" && !!result?.logs.length && (
              <pre>
                Console{"\n"}
                {result.logs.join("\n")}
              </pre>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
