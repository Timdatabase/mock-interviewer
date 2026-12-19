"use client";
import { Account } from "./Account";
import { useState, useSyncExternalStore } from "react";
import Form from "next/form";
import Link from "next/link";
import {
  topicOptions,
  isCodingInterview,
  type SessionConfig,
} from "@/lib/interview/config";
import styles from "./Guide.module.css";
import SessionPreview from "./SessionPreview";
const allFormats = [
  {
    value: "technical",
    label: "Coding",
    detail: "Solve a problem, run tests and explain your reasoning.",
  },
  {
    value: "ai-assisted",
    label: "AI-assisted coding",
    detail: "Pair with Patch to build, review and verify a solution.",
  },
  {
    value: "behavioral",
    label: "Behavioral",
    detail: "Tell a story about your work and handle follow-up questions.",
  },
  {
    value: "system-design",
    label: "System design",
    detail: "Plan an architecture and weigh the tradeoffs.",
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
  const format = formats.find((item) => item.value === page);
  return (
    <main className={styles.guide}>
      <header className={styles.mast}>
        <a href="#" className={styles.logo}>
          Signal
        </a>
        <nav aria-label="Main">
          <a
            href="#"
            aria-current={
              !format && page !== "preview" && page !== "chrome"
                ? "page"
                : undefined
            }
          >
            Practice
          </a>
          <a
            href="#preview"
            aria-current={page === "preview" ? "page" : undefined}
          >
            Sample round
          </a>
          <a
            href="#chrome"
            aria-current={page === "chrome" ? "page" : undefined}
          >
            Chrome extension
          </a>
          <Link href="/companion">Companion ↗</Link>
          <Account />
        </nav>
      </header>
      {format ? (
        <Setup key={format.value} format={format} />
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
        <>
          <section className={styles.cover}>
            <div>
              <p className={styles.kicker}>The interview field guide</p>
              <h1>
                What would you
                <br />
                like to <em>practice?</em>
              </h1>
              <p>
                Choose a round to work through on your own or talk it over with
                Sam, your voice interviewer.
              </p>
            </div>
            <div className={styles.landscape} aria-hidden="true" />
          </section>
          <nav className={styles.index} aria-label="Choose an interview format">
            {formats.map((item) => (
              <a href={"#" + item.value} key={item.value}>
                <strong>{item.label}</strong>
                <span>{item.detail}</span>
                <b aria-hidden="true">→</b>
              </a>
            ))}
          </nav>
        </>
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
      <a className={styles.start} href={"#" + type}>
        Set up this round →
      </a>
    </section>
  );
}

function Setup({ format }: { format: (typeof allFormats)[number] }) {
  const type = format.value;
  const [tags, setTags] = useState<string[]>([]);
  const [duration, setDuration] = useState(
    type === "ai-assisted" ? "45" : "30",
  );
  const [level, setLevel] = useState("mid");
  return (
    <section className={styles.setup}>
      <a href="#" className={styles.back}>
        ← All formats
      </a>
      <h1>{format.label}</h1>
      <p>{format.detail}</p>
      <Form action="/interview">
        <input type="hidden" name="interviewType" value={type} />
        <input type="hidden" name="tags" value={tags.join(",")} />
        <input type="hidden" name="difficulty" value={level} />
        <input type="hidden" name="duration" value={duration} />
        <fieldset>
          <legend>Experience level</legend>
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
          <legend>Session length</legend>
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
          <label className={styles.difficulty}>
            Problem difficulty
            <select name="problemDifficulty" defaultValue="any">
              <option value="any">Surprise me · any difficulty</option>
              <option value="easy">Easy · build momentum</option>
              <option value="medium">Medium · stretch your thinking</option>
              <option value="hard">Hard · take on a challenge</option>
            </select>
          </label>
        )}
        <details>
          <summary>
            Topics & preferences{" "}
            <span>{tags.length ? `${tags.length} selected` : "Optional"}</span>
            <i aria-hidden="true">＋</i>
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
                      setTags((previous) =>
                        previous.includes(tag)
                          ? previous.filter((value) => value !== tag)
                          : [...previous, tag],
                      )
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
                <i aria-hidden="true">＋</i>
              </summary>
              <div className={styles.fields}>
                <label>
                  Target role
                  <input
                    name="role"
                    defaultValue="Software Engineer"
                    required
                    maxLength={100}
                  />
                </label>
                <label>
                  Company focus
                  <input name="company" defaultValue="Generic" maxLength={80} />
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
        <div className={styles.submit}>
          <p>Voice is optional. You can add your own questions in the room.</p>
          <button className={styles.start} type="submit">
            Enter interview room →
          </button>
        </div>
      </Form>
    </section>
  );
}
