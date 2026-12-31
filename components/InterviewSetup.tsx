"use client";
import dynamic from "next/dynamic";
import { Account } from "./Account";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  Bug,
  FileUser,
  CodeXml,
  Lightbulb,
  MessagesSquare,
  Network,
  Sparkles,
  Clock3,
  ChartNoAxesColumn,
  SlidersHorizontal,
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Check,
  Layers,
  Gauge,
} from "lucide-react";
import SignalLogo from "./SignalLogo";
import MicPreview from "./MicPreview";
import Form from "next/form";
import Link from "next/link";
import {
  topicOptions,
  isCodingInterview,
  type SessionConfig,
} from "@/lib/interview/config";
import styles from "./Guide.module.css";
import SessionPreview from "./SessionPreview";
const ResumeSetup = dynamic(() => import("./ResumeSetup"), { ssr: false });
const Progress = dynamic(() => import("./Progress"), { ssr: false });
const PrepPlanner = dynamic(() => import("./PrepPlanner"), { ssr: false });
const allFormats = [
  {
    value: "technical",
    label: "Coding",
    icon: CodeXml,
    detail: "Algorithms and data structures",
  },
  {
    value: "debugging",
    label: "Debugging",
    icon: Bug,
    detail: "Repair or rewrite faulty code",
  },
  {
    value: "ai-assisted",
    label: "AI-assisted coding",
    icon: Sparkles,
    detail: "Pair with a coding assistant",
  },
  {
    value: "behavioral",
    label: "Behavioral",
    icon: MessagesSquare,
    detail: "Stories and soft skills",
  },
  {
    value: "resume-grill",
    label: "Resume Grill",
    icon: FileUser,
    detail: "Defend your experience and results",
  },
  {
    value: "system-design",
    label: "System design",
    icon: Network,
    detail: "Architecture and scale",
  },
  {
    value: "product-sense",
    label: "Product sense",
    icon: Lightbulb,
    detail: "PM cases, users and metrics",
  },
] as const;

function subscribe(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}
function currentPage() {
  return window.location.hash.slice(1);
}

export default function InterviewSetup({
  codingPartner,
}: {
  codingPartner: boolean;
}) {
  const formats = allFormats.filter(
    (f) => codingPartner || f.value !== "ai-assisted",
  );
  const page = useSyncExternalStore(subscribe, currentPage, () => "");
  if (page === "resume-grill") return <ResumeSetup />;
  const format = formats.find((item) => item.value === page);
  return (
    <main className={styles.guide}>
      <header className={styles.mast}>
        <a href="#" className={styles.logo}>
          <SignalLogo />
        </a>
        <nav aria-label="Main">
          <a
            href="#"
            aria-current={
              page !== "progress" &&
              page !== "prep" &&
              page !== "preview" &&
              page !== "chrome"
                ? "page"
                : undefined
            }
          >
            Practice
          </a>
          <a
            href="#progress"
            aria-current={page === "progress" ? "page" : undefined}
          >
            Progress
          </a>
          <a href="#prep" aria-current={page === "prep" ? "page" : undefined}>
            Prep<span className={styles.long}> plan</span>
          </a>
          <a
            href="#preview"
            aria-current={page === "preview" ? "page" : undefined}
          >
            Sample<span className={styles.long}> round</span>
          </a>
          <a
            href="#chrome"
            aria-current={page === "chrome" ? "page" : undefined}
          >
            Chrome<span className={styles.long}> extension</span>
          </a>
          <Link href="/companion">
            Companion <ArrowUpRight size={14} />
          </Link>
          <Link href="/plans" prefetch={false}>
            Plans
          </Link>
        </nav>
        <div className={styles.account}>
          <Account />
        </div>
      </header>
      {page === "progress" ? (
        <Progress />
      ) : page === "prep" ? (
        <PrepPlanner aiAvailable={codingPartner} />
      ) : page === "chrome" ? (
        <section className={styles.setup}>
          <a href="#" className={styles.back}>
            ← All formats
          </a>
          <h1>Signal for Chrome</h1>
          <p>
            Practice beside your editor with a timer, three hints, notes and a
            debrief. Written rounds work offline.
          </p>
          <ol className={styles.install}>
            <li>Download and unzip the extension into a folder you’ll keep.</li>
            <li>
              Open <code>chrome://extensions</code> in desktop Chrome and enable
              Developer mode.
            </li>
            <li>
              Choose <strong>Load unpacked</strong> and select the folder
              containing <code>manifest.json</code>.
            </li>
            <li>
              Open a LeetCode problem. Click Sam for voice or open the Signal
              side panel for written practice.
            </li>
          </ol>
          <a className={styles.start} href="/signal-chrome.zip" download>
            Download extension (.zip) ↓
          </a>
        </section>
      ) : page === "preview" ? (
        <Sample formats={formats} />
      ) : (
        <Setup formats={formats} format={format ?? allFormats[0]} />
      )}
    </main>
  );
}

function Sample({
  formats,
}: {
  formats: readonly (typeof allFormats)[number][];
}) {
  const [type, setType] = useState<SessionConfig["interviewType"]>("technical");
  return (
    <section className={styles.sample}>
      <a href="#" className={styles.back}>
        ← All formats
      </a>
      <h1>Sample round</h1>
      <div className={styles.choices}>
        {formats.map((item) => (
          <button
            type="button"
            key={item.value}
            aria-pressed={type === item.value}
            onClick={() => setType(item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <SessionPreview type={type} key={type} />
      <a
        className={styles.start}
        href={
          type === "resume-grill"
            ? "/interview?interviewType=resume-grill"
            : "#" + type
        }
      >
        Set up this round →
      </a>
    </section>
  );
}

type Format = (typeof allFormats)[number];
function Setup({
  format,
  formats,
}: {
  format: Format;
  formats: readonly Format[];
}) {
  const type = format.value;
  const [selection, setSelection] = useState<
    Partial<Record<Format["value"], string[]>>
  >({});
  const tags = selection[type] ?? [];
  const [duration, setDuration] = useState("30");
  const [level, setLevel] = useState("mid");
  const [difficulty, setDifficulty] = useState("any");
  const [company, setCompany] = useState("Generic");
  const [result, setResult] = useState<{ filter: string; count: number }>();
  const filter = JSON.stringify({
    interviewType: type,
    tags,
    company,
    problemDifficulty: isCodingInterview(type) ? difficulty : "any",
  });
  const count = result?.filter === filter ? result.count : undefined;
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch("/api/interview/count", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: filter,
          signal: controller.signal,
        });
        if (!response.ok) return;
        const data = await response.json();
        if (!controller.signal.aborted)
          setResult({ filter, count: data.count });
      } catch {
        /* The room still handles selection if the preview is offline. */
      }
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [filter]);
  return (
    <section className={styles.setup}>
      <div className={styles.heading}>
        <h1>
          Set up your interview<span>.</span>
        </h1>
        <p>
          Choose a format or{" "}
          <a className={styles.back} href="#prep">
            build a plan from your prep guide →
          </a>
        </p>
      </div>
      <Form action="/interview" className={styles.studio}>
        <div className={styles.controls}>
          <fieldset>
            <legend>Interview type</legend>
            <div className={styles.formats}>
              {formats.map((f) => (
                <a
                  key={f.value}
                  href={
                    f.value === "resume-grill"
                      ? "/interview?interviewType=resume-grill"
                      : "#" + f.value
                  }
                  aria-current={f.value === type ? "true" : undefined}
                >
                  <f.icon size={26} strokeWidth={1.7} />
                  <i>
                    {f.value === type && <Check size={13} strokeWidth={3} />}
                  </i>
                  <strong>{f.label}</strong>
                  <span>{f.detail}</span>
                </a>
              ))}
            </div>
          </fieldset>
          <input type="hidden" name="interviewType" value={type} />
          <input type="hidden" name="tags" value={tags.join(",")} />
          <input type="hidden" name="difficulty" value={level} />
          <input type="hidden" name="duration" value={duration} />
          <fieldset>
            <legend>
              <ChartNoAxesColumn size={18} />
              Experience level
            </legend>
            <div className={styles.choices}>
              {["junior", "mid", "senior"].map((value, index) => (
                <button
                  type="button"
                  key={value}
                  aria-pressed={level === value}
                  onClick={() => setLevel(value)}
                >
                  {["Junior", "Mid-level", "Senior"][index]}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>
              <Clock3 size={17} />
              Session length
            </legend>
            <div className={styles.choices}>
              {["15", "30", "45", "60"].map((value) => (
                <button
                  type="button"
                  key={value}
                  aria-pressed={duration === value}
                  onClick={() => setDuration(value)}
                >
                  {value} min
                </button>
              ))}
            </div>
          </fieldset>
          {isCodingInterview(type) && (
            <fieldset>
              <legend>
                <Gauge size={18} />
                Problem difficulty
              </legend>
              <input
                type="hidden"
                name="problemDifficulty"
                value={difficulty}
              />
              <div className={styles.choices}>
                {["any", "easy", "medium", "hard"].map((item) => (
                  <button
                    type="button"
                    key={item}
                    aria-pressed={difficulty === item}
                    onClick={() => setDifficulty(item)}
                  >
                    {item[0].toUpperCase() + item.slice(1)}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          <details>
            <summary>
              <SlidersHorizontal size={17} />
              Topics & preferences{" "}
              <span>
                {tags.length ? `${tags.length} selected` : "Optional"}
              </span>
              <ChevronDown size={18} />
            </summary>
            <div>
              <fieldset>
                <legend>
                  Pick your topics <span>Optional</span>
                </legend>
                <div className={styles.choices}>
                  {topicOptions[type].map((tag) => (
                    <button
                      type="button"
                      key={tag}
                      aria-pressed={tags.includes(tag)}
                      onClick={() =>
                        setSelection({
                          ...selection,
                          [type]: tags.includes(tag)
                            ? tags.filter((t) => t !== tag)
                            : [...tags, tag],
                        })
                      }
                    >
                      {tags.includes(tag) && <span aria-hidden="true">✓ </span>}
                      {tag.replaceAll("-", " ")}
                    </button>
                  ))}
                </div>
                <p>
                  Leave these open for a random question. You can bring your own
                  questions inside.
                </p>
              </fieldset>
              <details>
                <summary>
                  Role & company <span>Personalize your conversation</span>
                  <ChevronDown size={18} />
                </summary>
                <div className={styles.fields}>
                  <label>
                    Target role
                    <input
                      name="role"
                      key={type === "product-sense" ? "pm" : "eng"}
                      defaultValue={
                        type === "product-sense"
                          ? "Product Manager"
                          : "Software Engineer"
                      }
                      required
                      maxLength={100}
                    />
                  </label>
                  <label>
                    Company focus
                    <input
                      name="company"
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      maxLength={80}
                    />
                    <small>Generic uses general practice questions.</small>
                  </label>
                </div>
              </details>
              <label className={styles.check}>
                <input type="hidden" name="avoidRecent" value="false" />
                <input
                  type="checkbox"
                  name="avoidRecent"
                  value="true"
                  defaultChecked
                />
                <span>
                  Keep it fresh{" "}
                  <small>Prefer questions I haven’t practiced recently.</small>
                </span>
              </label>
            </div>
          </details>
        </div>
        <aside className={styles.overview}>
          <MicPreview />
          <div className={styles.summary}>
            <dl aria-live="polite">
              <div>
                <dt>
                  <Layers size={16} />
                  Interview type
                </dt>
                <dd>{format.label}</dd>
              </div>
              <div>
                <dt>
                  <ChartNoAxesColumn size={17} />
                  Level
                </dt>
                <dd>
                  {level === "mid"
                    ? "Mid-level"
                    : level === "junior"
                      ? "Junior"
                      : "Senior"}
                </dd>
              </div>
              <div>
                <dt>
                  <Clock3 size={16} />
                  Duration
                </dt>
                <dd>{duration} minutes</dd>
              </div>
            </dl>
            {count === 0 && (
              <div className={styles.empty} role="status">
                No questions match these filters.{" "}
                <button
                  type="button"
                  onClick={() => {
                    setCompany("Generic");
                    setDifficulty("any");
                    setSelection({ ...selection, [type]: [] });
                  }}
                >
                  Reset filters
                </button>
              </div>
            )}
            <button
              className={styles.start}
              type="submit"
              disabled={count === 0}
            >
              Start interview <ArrowRight size={19} />
            </button>
            <p aria-live="polite">
              {count
                ? count +
                  " matching question" +
                  (count === 1 ? "" : "s") +
                  " · "
                : ""}
              Voice is optional
            </p>
          </div>
        </aside>
      </Form>
    </section>
  );
}
