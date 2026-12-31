"use client";
import { useState } from "react";
import {
  ArrowRight,
  Upload,
  Download,
  CalendarDays,
  Check,
  FileText,
} from "lucide-react";
import { maxGuide, readGuide } from "@/lib/prep/read";
import { rooms, buildRoutes } from "@/lib/prep/routes";
import { localDrills, planSchema, schedule } from "@/lib/prep/plan";
import { loadPlan, savePlan, type PrepSession } from "@/lib/prep/session";
import styles from "./Prep.module.css";
import guideStyles from "./Guide.module.css";

const sample = `Software engineer • Final round
45 min live coding. Focus on graph traversal and explaining complexity.
45 min system design. Expect questions on caching and reliability.
30 min behavioral interview. Prepare a story about resolving a disagreement.`;

export default function PrepPlanner({ aiAvailable }: { aiAvailable: boolean }) {
  const [plan, setPlan] = useState(loadPlan);
  const [editing, setEditing] = useState(!plan);
  const [guide, setGuide] = useState(plan?.guide ?? "");
  const [days, setDays] = useState(plan?.days ?? 5);
  const [minutes, setMinutes] = useState(plan?.minutes ?? 30);
  const [ai, setAi] = useState(aiAvailable && !!plan?.ai);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [stored, setStored] = useState(true);
  function persist(next: PrepSession | null) {
    setStored(savePlan(next));
    setPlan(next);
  }
  function clear() {
    if (
      !confirm("Clear this guide, plan and all completed practice in this tab?")
    )
      return;
    persist(null);
    setGuide("");
    setEditing(true);
    setError("");
    setAi(false);
  }
  async function upload(file: File) {
    if (busy) return;
    setBusy("Reading guide…");
    setError("");
    try {
      setGuide(await readGuide(file));
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Couldn’t read this guide. Paste the text instead.",
      );
    } finally {
      setBusy("");
    }
  }
  async function build() {
    const input = { guide: guide.trim(), minutes, days };
    if (input.guide.length < 20) {
      setError(
        "Add at least 20 characters about the interview rounds or skills.",
      );
      return;
    }
    setError("");
    setBusy("Building plan…");
    try {
      let drills;
      if (ai) {
        const res = await fetch("/api/prep", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });
        const result = await res.json();
        if (!res.ok) throw Error(result.error);
        drills = planSchema.parse(result).drills;
      } else drills = localDrills(input.guide);
      const routed = buildRoutes(drills, aiAvailable, ai);
      persist({ ...input, ai, drills: routed, done: [] });
      setEditing(false);
      window.scrollTo(0, 0);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Try again or switch to private planning.",
      );
    } finally {
      setBusy("");
    }
  }
  if (plan && !editing)
    return (
      <Agenda
        plan={plan}
        stored={stored}
        onChange={persist}
        edit={() => setEditing(true)}
        clear={clear}
      />
    );
  return (
    <section className={styles.page}>
      <h1>
        Build your prep plan<span>.</span>
      </h1>
      <p>
        Turn a recruiter’s guide into daily practice and mock interview
        questions.
      </p>
      <form
        className={styles.grid}
        onSubmit={(e) => {
          e.preventDefault();
          void build();
        }}
      >
        <fieldset disabled={!!busy}>
          <div className={styles.row}>
            <h2>Interview guide</h2>
            <button
              type="button"
              onClick={() => {
                setGuide(sample);
                setError("");
              }}
            >
              Try an example
            </button>
          </div>
          <label
            className={styles.upload}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const file = e.dataTransfer.files[0];
              if (file) void upload(file);
            }}
          >
            <Upload size={23} />
            <strong>Choose a file or drop it here</strong>
            <small>
              PDF with selectable text, TXT or Markdown · Up to 10 MB
            </small>
            <input
              aria-label="Upload guide"
              type="file"
              accept=".pdf,.txt,.md"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void upload(file);
              }}
            />
          </label>
          <label className={styles.row} htmlFor="guide">
            Paste or edit text{" "}
            <small>{guide.length.toLocaleString()} / 40,000</small>
          </label>
          <textarea
            id="guide"
            required
            value={guide}
            placeholder="Paste your interview invitation, role description or prep notes here…"
            onChange={(e) => {
              setGuide(e.target.value);
              setError("");
            }}
          />
          {guide.length > maxGuide && (
            <p role="alert">Shorten your text to 40,000 characters.</p>
          )}
        </fieldset>
        <fieldset className={styles.panel} disabled={!!busy}>
          <h2>
            <CalendarDays size={19} /> Study schedule
          </h2>
          <div className={styles.fields}>
            <label>
              Days to prep
              <select
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
              >
                {Array.from({ length: 14 }, (_, i) => (
                  <option key={i} value={i + 1}>
                    {i + 1} {i ? "days" : "day"}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Daily practice
              <select
                value={minutes}
                onChange={(e) => setMinutes(Number(e.target.value))}
              >
                {[15, 30, 45, 60, 90].map((n) => (
                  <option value={n} key={n}>
                    {n} min
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className={styles.note}>
            <FileText size={19} />
            <div>
              <strong>{days * minutes} minutes of practice</strong>
              <p>
                Each drill includes a study task, a question to rehearse and a
                checklist for your answer.
              </p>
            </div>
          </div>
          {aiAvailable && (
            <label className={styles.toggle}>
              <input
                type="checkbox"
                checked={ai}
                onChange={(e) => setAi(e.target.checked)}
              />{" "}
              Personalize with AI
            </label>
          )}
          <small>
            {ai
              ? "Signal sends the edited text to OpenAI. Remove private details first. Uses one assistant request and requires beta access on the hosted site."
              : "Private mode matches your text to practice topics in this browser. Your guide and progress stay in this tab until you clear them or close it."}
          </small>
          {plan && (
            <small>
              Rebuilding replaces the current plan and resets progress.
            </small>
          )}
          {error && <p role="alert">{error}</p>}
          <button
            className={guideStyles.start}
            disabled={!!busy || guide.length > maxGuide}
          >
            {busy || (plan ? "Rebuild plan" : "Build my plan")}{" "}
            <ArrowRight size={18} />
          </button>
          {plan && (
            <button
              type="button"
              onClick={() => {
                setGuide(plan.guide);
                setDays(plan.days);
                setMinutes(plan.minutes);
                setAi(aiAvailable && plan.ai);
                setError("");
                setEditing(false);
              }}
            >
              Keep current plan
            </button>
          )}
        </fieldset>
      </form>
    </section>
  );
}

type AgendaProps = {
  plan: PrepSession;
  stored: boolean;
  onChange: (p: PrepSession) => void;
  edit: () => void;
  clear: () => void;
};
function Agenda({ plan, stored, onChange, edit, clear }: AgendaProps) {
  const { drills, days, minutes, done } = plan;
  const agenda = schedule(drills, days, minutes);
  const slots = agenda.flat();
  const extra = drills
    .map((d, index) => ({ d, index }))
    .filter(({ index }) => !slots.some((s) => s.index === index));
  const first = agenda.findIndex((group) =>
    group.some((slot) => !done.includes(slot.id)),
  );
  const [day, setDay] = useState(Math.max(0, first));
  function download() {
    const text =
      agenda
        .map((group, i) =>
          [
            "Day " + (i + 1),
            ...group.map((slot) => {
              const d = drills[slot.index];
              return [
                (done.includes(slot.id) ? "[x] " : "[ ] ") +
                  d.title +
                  " · " +
                  slot.minutes +
                  " min",
                slot.task,
                d.question,
                d.followUp,
                "Self-check — " + d.check,
              ].join("\n");
            }),
          ].join("\n\n"),
        )
        .join("\n\n") +
      extra
        .map(
          ({ d }) =>
            "\n\nExtra practice · " +
            d.title +
            "\n" +
            d.task +
            "\n" +
            d.question +
            "\n" +
            d.followUp +
            "\n" +
            d.check,
        )
        .join("");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([text], { type: "text/plain;charset=utf-8" }),
    );
    a.download = "signal-prep.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <section className={styles.page}>
      <h1>
        Your prep plan<span>.</span>
      </h1>
      <p>
        {days} {days === 1 ? "day" : "days"} · {minutes} min per day ·{" "}
        {plan.ai ? "AI-assisted" : "Private mode"} ·{" "}
        {slots.filter((s) => done.includes(s.id)).length} of {slots.length}{" "}
        complete
      </p>
      <div className={styles.actions}>
        <a href="/interview?interviewType=resume-grill">
          Practice with your résumé ↗
        </a>
        <button onClick={edit}>Edit guide</button>
        <button onClick={download}>
          <Download size={15} /> Download plan
        </button>
        <button onClick={clear}>Clear plan</button>
      </div>
      {!stored && (
        <p role="alert">
          Tab storage is unavailable. Download your plan before leaving.
        </p>
      )}
      <div className={styles.coverage}>
        <strong>Practice areas</strong>
        {[...new Set(drills.map((d) => d.format))].map((format) => {
          const index = agenda.findIndex((group) =>
            group.some((s) => drills[s.index].format === format),
          );
          return (
            <button
              key={format}
              onClick={() => {
                if (index >= 0) setDay(index);
                else
                  document.getElementById("extra-practice")?.scrollIntoView();
              }}
            >
              {rooms[format]} · {index < 0 ? "Extra" : "Day " + (index + 1)}
            </button>
          );
        })}
      </div>
      {extra.length > 0 && (
        <p>
          Your time budget covers {drills.length - extra.length} of{" "}
          {drills.length} drills.{" "}
          <a
            href="#extra-practice"
            onClick={(e) => {
              e.preventDefault();
              document.getElementById("extra-practice")?.scrollIntoView();
            }}
          >
            See extra practice ↓
          </a>
        </p>
      )}
      <div className={styles.agenda}>
        <nav aria-label="Study days">
          {agenda.map((group, i) => (
            <button
              key={i}
              aria-current={day === i ? "step" : undefined}
              onClick={() => setDay(i)}
            >
              <strong>Day {i + 1}</strong>
              {group.every((slot) => done.includes(slot.id)) ? (
                <Check size={17} />
              ) : (
                <small>
                  {group.length} {group.length === 1 ? "drill" : "drills"}
                </small>
              )}
            </button>
          ))}
        </nav>
        <div className={styles.list}>
          {agenda[day].map((slot) => {
            const id = slot.id,
              d = drills[slot.index],
              checked = done.includes(id);
            return (
              <article key={id} className={styles.panel}>
                <div className={styles.row}>
                  <small>
                    {slot.review ? "Review · " : ""}
                    {slot.minutes} min · {rooms[d.format]}
                  </small>
                  <label className={styles.toggle}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        onChange({
                          ...plan,
                          done: checked
                            ? done.filter((v) => v !== id)
                            : [...done, id],
                        })
                      }
                    />{" "}
                    Done
                  </label>
                </div>
                <h2>{d.title}</h2>
                <blockquote>“{d.evidence}”</blockquote>
                <p>{slot.task}</p>
                <small>
                  {Math.floor(slot.minutes / 5)} min to plan ·{" "}
                  {slot.minutes - 2 * Math.floor(slot.minutes / 5)} min to
                  practice · {Math.floor(slot.minutes / 5)} min to review
                </small>
                <div className={styles.prompt}>
                  <strong>Practice question</strong>
                  <p>{d.question}</p>
                </div>
                <details>
                  <summary>Follow-up and self-check</summary>
                  <p>{d.followUp}</p>
                  <p>{d.check}</p>
                </details>
                {stored && (
                  <a
                    className={guideStyles.start}
                    href={"/interview?prep=" + id}
                  >
                    Open {rooms[d.format]} <ArrowRight size={18} />
                  </a>
                )}
              </article>
            );
          })}
          {extra.length > 0 && (
            <section id="extra-practice" className={styles.panel}>
              <h2>Extra practice</h2>
              <p>Optional drills outside your scheduled time.</p>
              {extra.map(({ d, index }) => (
                <div key={index}>
                  <strong>{d.title}</strong>
                  <p>{d.question}</p>
                  {stored && (
                    <a href={"/interview?prep=extra-" + index}>
                      {done.includes("extra-" + index) ? "✓ " : ""}Open{" "}
                      {rooms[d.format]} ↗
                    </a>
                  )}
                </div>
              ))}
            </section>
          )}
          <small>
            Your plan and lab drafts stay in this tab. Interview summaries
            follow your Progress settings. Download a copy before closing it.
            Starting voice shares the practice question with Sam.
          </small>
          {day + 1 < days && (
            <button
              onClick={() => {
                setDay(day + 1);
                window.scrollTo(0, 0);
              }}
            >
              Day {day + 2} →
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
