"use client";
import { useState, useEffect, useMemo } from "react";
import { Upload, ArrowRight } from "lucide-react";
import {
  experiencesFrom,
  modes,
  makeRound,
  type ResumeMode,
  type ResumeRound,
} from "@/lib/interview/resume";
import { configSchema } from "@/lib/interview/config";
import { loadPlan } from "@/lib/prep/session";
import { readGuide, maxGuide } from "@/lib/prep/read";
import { Account } from "./Account";
import Interviewer from "./Interviewer";
import s from "./Prep.module.css";
import g from "./Guide.module.css";
import css from "./Resume.module.css";

const sample = `Northwind · Backend Engineer
• Improved API performance by 40% using Redis caching.
• Built a benchmark suite to monitor regressions.

Brightline · Project Lead
• Led a team of four to launch onboarding for 800 users.
• Managed the rollout across two markets.

Customer research project
• Designed a customer feedback study that changed our pricing strategy.`;

export default function ResumeSetup({
  prepSlot,
  minutes = 20,
  guide: provided,
  check,
}: {
  prepSlot?: string;
  minutes?: number;
  guide?: string;
  check?: string;
}) {
  const [uploaded, setUploaded] = useState(false);
  const [text, setText] = useState("");
  const [guide, setGuide] = useState(provided ?? "");
  const [mode, setMode] = useState<ResumeMode>("project");
  const [duration, setDuration] = useState(Math.min(90, Math.max(5, minutes)));
  const [role, setRole] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [selection, setSelection] = useState<string[] | null>(null);
  const [rounds, setRounds] = useState<ResumeRound[]>([]);
  useEffect(() => {
    if (provided === undefined) {
      const saved = loadPlan();
      if (saved) queueMicrotask(() => setGuide(saved.guide));
    }
  }, [provided]);
  const experiences = useMemo(
    () => experiencesFrom(text, guide),
    [text, guide],
  );
  const selected = selection ?? experiences.map((c) => c.text);
  function update(value: string, isGuide = false) {
    (isGuide ? setGuide : setText)(value);
    setSelection(null);
    setError("");
  }
  function upload(isGuide = false) {
    return (
      <label className={s.upload}>
        <Upload size={20} />
        {busy
          ? "Reading file…"
          : isGuide
            ? "Upload prep guide"
            : "Upload résumé"}
        <small>PDF, TXT or Markdown · up to 10 MB</small>
        <input
          type="file"
          disabled={busy}
          aria-label={isGuide ? "Upload prep guide" : "Upload résumé"}
          accept=".pdf,.txt,.md"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            setBusy(true);
            setError("");
            try {
              update(await readGuide(file), isGuide);
              if (!isGuide) setUploaded(true);
            } catch (err) {
              setError(
                err instanceof Error ? err.message : "Paste the text instead.",
              );
            } finally {
              setBusy(false);
            }
          }}
        />
      </label>
    );
  }
  if (rounds.length)
    return (
      <Interviewer
        config={configSchema.parse({
          interviewType: "resume-grill",
          role: role.trim() || "Software Engineer",
          duration,
        })}
        initialQuestion={rounds[0].question}
        initialTotal={rounds.length}
        initialSeen={[rounds[0].question.id]}
        resumeRounds={rounds}
        prepSlot={prepSlot}
        prepCheck={check}
      />
    );
  return (
    <main className={g.guide}>
      <header className={g.mast}>
        <a href={prepSlot ? "/#prep" : "/"}>
          ← {prepSlot ? "Prep plan" : "All interviews"}
        </a>
        <Account />
      </header>
      <section className={s.page}>
        <h1>
          Resume <span>Grill</span>
        </h1>
        <p>
          Upload or paste your résumé. Sam will dig into your roles, projects
          and decisions, then follow up on what you say.
        </p>
        <div className={s.grid}>
          <div className={s.list}>
            <div className={s.row}>
              <h2>Your résumé</h2>
              <button
                disabled={busy}
                onClick={() => {
                  setUploaded(false);
                  update(text ? "" : sample);
                }}
              >
                {text ? "Clear résumé" : "Try a sample"}
              </button>
            </div>
            {!uploaded && upload()}
            {uploaded && (
              <button onClick={() => setUploaded(false)}>
                View or edit extracted résumé text
              </button>
            )}
            <textarea
              hidden={uploaded}
              aria-label="Résumé text"
              disabled={busy}
              maxLength={maxGuide}
              placeholder="Paste your résumé with a heading for each role or project…"
              value={text}
              onChange={(e) => update(e.target.value)}
            />
            <details className={css.guide}>
              <summary>
                {guide
                  ? "Prep guide applied · edit"
                  : "Match a prep guide (optional)"}
              </summary>
              <p>
                Shared keywords move relevant experiences up. Editing this copy
                won’t change your plan.
              </p>
              {upload(true)}
              <textarea
                disabled={busy}
                aria-label="Prep guide"
                value={guide}
                maxLength={maxGuide}
                placeholder="Paste the recruiter’s guide…"
                onChange={(e) => update(e.target.value, true)}
              />
            </details>
            {error && <p role="alert">{error}</p>}
            {text.trim() && (
              <>
                <div className={s.row}>
                  <h2>Your experience</h2>
                  <small>
                    {selected.length} of {experiences.length} included
                  </small>
                </div>
                {!experiences.length && (
                  <p>
                    Include a company or project heading followed by your
                    accomplishments.
                  </p>
                )}
                {experiences.length > 0 && (
                  <>
                    <div className={css.summary}>
                      {experiences
                        .filter((c) => selected.includes(c.text))
                        .map((c) => (
                          <div key={c.text}>
                            <strong>{c.title}</strong>
                            {c.subtitle && <small>{c.subtitle}</small>}
                            {c.matched.length > 0 && (
                              <small>
                                Guide match · {c.matched.join(", ")}
                              </small>
                            )}
                          </div>
                        ))}
                    </div>
                    <details className={css.guide}>
                      <summary>Review details or narrow the focus</summary>
                      <small>
                        All experiences are included by default. To fix a
                        grouping, start a heading with <b>## </b> in the text
                        above, for example <b>## Northwind — Engineer</b>.
                      </small>
                      <div className={css.experiences}>
                        {experiences.map((c) => (
                          <label key={c.text} className={css.option}>
                            <input
                              type="checkbox"
                              checked={selected.includes(c.text)}

                              onChange={(e) =>
                                setSelection(
                                  e.target.checked
                                    ? [...selected, c.text]
                                    : selected.filter((t) => t !== c.text),
                                )
                              }
                            />
                            <span>
                              <strong>{c.title}</strong>
                              {c.subtitle && <small>{c.subtitle}</small>}
                              <small>
                                {c.highlights.length}{" "}
                                {c.highlights.length === 1
                                  ? "highlight"
                                  : "highlights"}
                              </small>
                              {c.highlights.map((h, i) => (
                                <span key={i} className={css.highlight}>
                                  • {h}
                                </span>
                              ))}
                              <small>
                                {[
                                  ...c.tools.slice(0, 4),
                                  c.matched.length
                                    ? "Guide match · " + c.matched.join(", ")
                                    : "",
                                ]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </small>
                            </span>
                          </label>
                        ))}
                      </div>
                    </details>
                  </>
                )}
              </>
            )}
          </div>
          <aside className={s.panel}>
            <h2>Interview style</h2>
            {(Object.keys(modes) as ResumeMode[]).map((key) => (
              <button
                className={css.option}
                key={key}
                aria-pressed={mode === key}
                onClick={() => setMode(key)}
              >
                <span>
                  {modes[key][0]}
                  <small>{modes[key][1]}</small>
                </span>
              </button>
            ))}
            <div className={s.fields}>
              <label>
                Target role
                <input
                  className={css.role}
                  value={role}
                  maxLength={100}
                  placeholder="Software Engineer"
                  onChange={(e) => setRole(e.target.value)}
                />
              </label>
              <label>
                Duration
                <select
                  value={duration}
                  onChange={(e) => setDuration(Number(e.target.value))}
                >
                  {[...new Set([10, 20, 30, 45, duration])]
                    .sort((a, b) => a - b)
                    .map((n) => (
                      <option key={n} value={n}>
                        {n} min
                      </option>
                    ))}
                </select>
              </label>
            </div>
            <button
              className={g.start}
              disabled={busy || !selected.length}
              onClick={() =>
                setRounds(
                  experiences
                    .filter((c) => selected.includes(c.text))
                    .map((c, i) => makeRound(c, mode, i)),
                )
              }
            >
              Start Resume Grill <ArrowRight size={18} />
            </button>
            <small>
              After starting, choose Sam chat or voice, or practice in writing.
              Files are read in this tab. Sam and AI feedback can receive
              selected experiences, prompts and answers when used. Detailed
              history can save them to your account.
            </small>
          </aside>
        </div>
      </section>
    </main>
  );
}
