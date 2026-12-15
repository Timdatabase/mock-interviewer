"use client";
import VoiceRecap, { PastSessions } from "./VoiceRecap";
import { Account } from "./Account";
import { useMicShortcut } from "@/lib/voice/use-mic-shortcut";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  hintSteps,
  testFollowUp,
  type CoachingCheckpoint,
} from "@/lib/interview/coaching";
import { useElevenLabsProvider } from "@/lib/voice/elevenlabs";
import CoachingReview from "./CoachingReview";
import LiveTabCoach from "./LiveTabCoach";

import SignalLogo from "./SignalLogo";
import styles from "./PracticeCompanion.module.css";

import { interviewerSystemPrompt } from "@/lib/interview/prompts";

const lengths = [15, 30, 45, 60];
const coachPrompt = `${interviewerSystemPrompt}
The candidate has their own coding problem. After their introduction, invite them to explain the task in their own words. Do not invent requirements. Shared editor text is approximate OCR.`;

export default function PracticeCompanion({
  problem,
  compact,
}: {
  problem?: string;
  compact?: boolean;
}) {
  const voice = useElevenLabsProvider();
  const [subject, setSubject] = useState(
    problem
      ?.split("-")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ") ?? "",
  );
  const [minutes, setMinutes] = useState(30);
  const [page, setPage] = useState<"approach" | "test" | "journal">("approach");
  const title = subject.trim() || "Coding practice";
  const [startedAt, setStartedAt] = useState<number>();
  const [elapsed, setElapsed] = useState(0);
  const [review, setReview] = useState(false);
  const [ending, setEnding] = useState(false);
  const [approach, setApproach] = useState("");
  const [test, setTest] = useState("");
  const [response, setResponse] = useState("");
  const [error, setError] = useState("");
  const [hintIndex, setHintIndex] = useState(0);
  const [checkpoints, setCheckpoints] = useState<CoachingCheckpoint[]>([]);
  const transcriptEnd = useRef<HTMLDivElement>(null);
  const connected = voice.status === "connected";
  const connecting = voice.status === "connecting";
  useMicShortcut(connected, voice.toggleMute);
  const showReview =
    compact && (review || Boolean(startedAt && !connected && !connecting));

  useEffect(() => {
    if (!startedAt || review || showReview) return;
    function tick() {
      setElapsed(Math.floor((Date.now() - startedAt!) / 1000));
    }
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [review, startedAt, showReview]);

  useEffect(() => {
    const list = transcriptEnd.current?.parentElement;
    if (list) list.scrollTop = list.scrollHeight;
  }, [voice.transcript.length]);

  useEffect(() => {
    if (!compact) return;
    const status = showReview
      ? "View review"
      : connected
        ? "Ready to share"
        : connecting
          ? "Connecting…"
          : "Connect Sam";
    window.dispatchEvent(
      new CustomEvent("signal-status", {
        detail: { status, review: showReview },
      }),
    );
  }, [compact, connected, connecting, showReview]);

  useEffect(() => {
    if (!compact) return;
    window.dispatchEvent(
      new CustomEvent("signal-mic", {
        detail: { connected, muted: voice.isMuted },
      }),
    );
  }, [compact, connected, voice.isMuted]);

  useEffect(() => {
    if (!compact || !connected) return;
    window.addEventListener("signal-toggle-mic", voice.toggleMute);
    return () =>
      window.removeEventListener("signal-toggle-mic", voice.toggleMute);
  }, [compact, connected, voice.toggleMute]);

  const micControl = (
    <button
      onClick={voice.toggleMute}
      aria-keyshortcuts="Alt+Shift+M"
      title="Option/Alt + Shift + M"
    >
      {voice.isMuted ? "Unmute mic" : "Mute mic"}
    </button>
  );

  async function connect() {
    setError("");
    try {
      const start = Date.now();
      await voice.start(
        coachPrompt,
        "Hi, I’m Sam, your interviewer. Could you briefly introduce yourself?",
        false,
      );
      if (compact) setStartedAt(start);
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Could not connect Sam.",
      );
    }
  }

  function request(prompt: string, fallback: string, evidence?: string) {
    setError("");
    if (connected) {
      try {
        if (evidence) voice.sendContext(evidence);
        voice.sendMessage(prompt);
        setResponse("Sent to Sam.");
        return;
      } catch {
        setError(
          "Could not reach Sam. You can keep practicing with the prompt below.",
        );
      }
    }
    setResponse(fallback);
  }

  function checkpoint(kind: "approach" | "test") {
    const detail = (kind === "approach" ? approach : test).trim();
    if (!detail) return;
    const isTest = kind === "test";
    const label = isTest ? "Test result discussed" : "Approach discussed";
    setCheckpoints((previous) => [...previous, { kind, label, detail }]);
    request(
      isTest
        ? testFollowUp
        : "Briefly respond to my approach. Only ask a follow-up if something important is unclear.",
      isTest
        ? "What did this result establish?"
        : "How would you explain your approach with a small example?",
      JSON.stringify({ kind, candidateMaterial: detail }),
    );
    if (isTest) setTest("");
    else setApproach("");
  }

  function revealHint() {
    const hint = hintSteps[hintIndex];
    if (!hint) return;
    setHintIndex(hintIndex + 1);
    request(hint.prompt, hint.fallback);
    setCheckpoints((previous) => [
      ...previous,
      {
        kind: "hint",
        label: hint.label,
        detail: connected ? "Requested from Sam." : hint.fallback,
      },
    ]);
  }

  async function finish() {
    setEnding(true);
    setError("");
    try {
      if (connected) await voice.end();
      if (startedAt) setElapsed(Math.floor((Date.now() - startedAt) / 1000));
      setReview(true);
    } catch {
      setError("Could not close voice. Try ending the round again.");
    } finally {
      setEnding(false);
    }
  }

  function reset() {
    setStartedAt(undefined);
    setPage("approach");
    setElapsed(0);
    setReview(false);
    setApproach("");
    setTest("");
    setResponse("");
    setError("");
    setHintIndex(0);
    setCheckpoints([]);
  }

  useEffect(() => {
    if (!compact || !connected) return;
    function endRound() {
      if (!ending) void finish();
    }
    window.addEventListener("signal-finish", endRound);
    return () => window.removeEventListener("signal-finish", endRound);
  });

  if (compact)
    return (
      <main className={styles.panel + " " + styles.compact}>
        <header className={styles.header}>
          <SignalLogo /> Sam · Voice coach
        </header>
        <section className={styles.summary}>
          {showReview && startedAt ? (
            <VoiceRecap
              title={title}
              transcript={voice.transcript}
              start={startedAt}
              elapsed={elapsed}
              restart={reset}
            />
          ) : connected ? (
            <>
              <div className={styles.tools}>
                {micControl}
                <button onClick={finish} disabled={ending}>
                  End &amp; review
                </button>
              </div>
              <small>
                Mic {voice.isMuted ? "muted" : "on"} · Option/Alt + Shift + M to
                toggle
              </small>
              <LiveTabCoach voice={voice} />
              <p aria-live="polite">
                {
                  voice.transcript.filter((m) => m.role === "agent").at(-1)
                    ?.text
                }
              </p>
            </>
          ) : (
            <>
              <h1>{title}</h1>
              <p>
                Your microphone opens when you connect. Share your coding tab
                when you’re ready.
              </p>
              <Account>
                <button
                  className={styles.action}
                  onClick={connect}
                  disabled={connecting}
                >
                  {connecting ? "Connecting…" : "Connect Sam"}
                </button>
                <PastSessions />
              </Account>
            </>
          )}
          {(error || voice.error) && <p role="alert">{error || voice.error}</p>}
        </section>
      </main>
    );
  const remaining = Math.max(0, minutes * 60 - elapsed);
  const time = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`;
  const testing = page === "test";
  const draft = testing ? test : approach;
  return (
    <main className={styles.panel}>
      <header className={styles.header}>
        <Link href="/" aria-label="Signal home">
          <SignalLogo />
        </Link>
        <span>Coding companion</span>
        <Account />
        <Link href="/">Interview setup ↗</Link>
      </header>
      {!startedAt ? (
        <div className={styles.spread}>
          <section className={styles.intro}>
            <h1>
              Bring your <em>own problem.</em>
            </h1>
            <p>
              Keep your editor open. Use this notebook to explain your approach,
              work through a failing test, or ask Sam for a hint.
            </p>
          </section>
          <form
            className={styles.sheet}
            onSubmit={(event) => {
              event.preventDefault();
              setStartedAt(Date.now());
            }}
          >
            <label htmlFor="subject">Problem title</label>
            <input
              id="subject"
              maxLength={150}
              placeholder="e.g. Merge intervals"
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
            />
            <fieldset>
              <legend>Time to practice</legend>
              <div className={styles.lengths}>
                {lengths.map((length) => (
                  <button
                    key={length}
                    type="button"
                    aria-pressed={minutes === length}
                    onClick={() => setMinutes(length)}
                  >
                    {length} min
                  </button>
                ))}
              </div>
            </fieldset>
            <button className={styles.action}>Start mock interview →</button>
            <small>
              Start with written prompts. You can connect voice during the
              round.
            </small>
          </form>
        </div>
      ) : (
        <div className={styles.spread}>
          <aside className={styles.summary}>
            <h1>{title}</h1>
            {review ? (
              <>
                <p>
                  Round complete · {Math.floor(elapsed / 60)} min {elapsed % 60}{" "}
                  sec
                </p>
                <button className={styles.action} onClick={reset}>
                  Start another round →
                </button>
              </>
            ) : (
              <>
                <time aria-label="Time remaining">{time}</time>
                <progress
                  value={remaining}
                  max={minutes * 60}
                  aria-label="Time remaining"
                />
                <div className={styles.tools}>
                  {connected ? (
                    micControl
                  ) : (
                    <button onClick={connect} disabled={connecting || ending}>
                      {connecting ? "Connecting…" : "Connect Sam"}
                    </button>
                  )}
                  <button onClick={finish} disabled={connecting || ending}>
                    {ending ? "Ending…" : "End & review"}
                  </button>
                </div>
                <small>
                  {connected
                    ? voice.isSpeaking
                      ? "Sam is speaking"
                      : voice.isMuted
                        ? "Microphone muted"
                        : "Microphone open"
                    : "Connecting Sam opens your microphone."}
                </small>
                {connected && !ending && <LiveTabCoach voice={voice} />}
                {(error || voice.error) && (
                  <p role="alert">{error || voice.error}</p>
                )}
              </>
            )}
          </aside>
          <section className={styles.sheet}>
            {review ? (
              <CoachingReview checkpoints={checkpoints} />
            ) : (
              <>
                <nav aria-label="Notebook pages">
                  <button
                    aria-pressed={page === "approach"}
                    onClick={() => setPage("approach")}
                  >
                    Approach
                  </button>
                  <button
                    aria-pressed={testing}
                    onClick={() => setPage("test")}
                  >
                    Tests
                  </button>
                  <button
                    aria-pressed={page === "journal"}
                    onClick={() => setPage("journal")}
                  >
                    Journal ({checkpoints.length})
                  </button>
                </nav>
                {page === "journal" ? (
                  checkpoints.length ? (
                    <ol>
                      {checkpoints.map((item, index) => (
                        <li key={index}>
                          <strong>{item.label}</strong>
                          <p>{item.detail}</p>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p>
                      Discuss an approach or a test, or request a hint to begin
                      your journal.
                    </p>
                  )
                ) : (
                  <>
                    <h2>
                      {testing
                        ? "What did the test reveal?"
                        : "How would you solve it?"}
                    </h2>
                    <label htmlFor="draft">
                      {testing
                        ? "Input, expected result, and actual result"
                        : "Problem summary and approach"}
                    </label>
                    <textarea
                      id="draft"
                      key={page}
                      value={draft}
                      maxLength={6000}
                      onChange={(event) =>
                        (testing ? setTest : setApproach)(event.target.value)
                      }
                    />
                    <div className={styles.tools}>
                      <button
                        className={styles.action}
                        disabled={!draft.trim() || ending || connecting}
                        onClick={() =>
                          checkpoint(testing ? "test" : "approach")
                        }
                      >
                        {testing ? "Discuss test result" : "Discuss approach"}
                      </button>
                      <button
                        disabled={
                          hintIndex >= hintSteps.length || ending || connecting
                        }
                        onClick={revealHint}
                      >
                        {hintSteps[hintIndex]?.label ?? "All hints revealed"}
                      </button>
                    </div>
                  </>
                )}
                {response && (
                  <p className={styles.reply} role="status">
                    {response}
                  </p>
                )}
                {connected && (
                  <div
                    className={styles.transcript}
                    aria-label="Sam’s responses"
                    aria-live="polite"
                  >
                    {voice.transcript
                      .filter(({ role }) => role === "agent")
                      .map(({ id, text }) => (
                        <p key={id}>{text}</p>
                      ))}
                    <div ref={transcriptEnd} />
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
