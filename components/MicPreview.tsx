"use client";
import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import styles from "./Guide.module.css";

export default function MicPreview() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const analyser = useRef<AnalyserNode | null>(null);
  const [mode, setMode] = useState<
    "idle" | "requesting" | "testing" | "blocked"
  >("idle");
  const active = mode === "testing" || mode === "requesting";
  const release = useRef(() => {});

  useEffect(() => {
    const ctx = canvas.current!.getContext("2d")!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0,
      previous = -100,
      level = 0;
    const samples = new Uint8Array(512);
    function draw(now: number) {
      frame = requestAnimationFrame(draw);
      if (
        now - previous < 40 ||
        (reduced.matches && previous >= 0 && !analyser.current && level < 0.01)
      )
        return;
      previous = now;
      let peak = 0;
      if (analyser.current) {
        analyser.current.getByteTimeDomainData(samples);
        for (const v of samples) peak = Math.max(peak, Math.abs(v - 128) / 128);
      }
      level = Math.max(Math.min(1, peak * 3), level * 0.86);
      const t = reduced.matches ? 0 : now * 0.00045;
      ctx.clearRect(0, 0, 480, 480);
      // Latitude rings with a traveling ripple. Depth controls the point brightness.
      for (let ring = 1; ring < 68; ring++) {
        const a = (ring * Math.PI) / 68,
          r = Math.sin(a),
          y = Math.cos(a);
        const count = Math.floor(160 * r) + 6;
        for (let i = 0; i < count; i++) {
          const b = (2 * Math.PI * i) / count + t * 0.18;
          const x = r * Math.cos(b),
            z = r * Math.sin(b);
          const wave = Math.sin(3 * b + t + 2 * y) * r;
          const bend = 0.17 * wave + 0.085 * Math.sin(6 * a - t * 1.6) * r;
          const scale =
            173 *
            (1 +
              0.07 * wave +
              0.06 * Math.sin(a * 4 + b * 2 - t) * r +
              level * 0.13);
          const px = x * scale,
            py = (y * 0.96 + z * 0.23 + bend) * scale;
          const depth = z * 0.9 - y * 0.23;
          ctx.globalAlpha =
            (0.48 + 0.39 * depth + 0.12 * wave) * (1 + level * 0.12);
          ctx.fillStyle = wave > 0.25 ? "#96ffca" : "#37fa91";
          const size = 2.45 + depth * 0.75;
          ctx.fillRect(
            240 + px * 0.956 + py * 0.292,
            240 + py * 0.956 - px * 0.292,
            size,
            size,
          );
        }
      }
    }
    draw(0);
    return () => {
      cancelAnimationFrame(frame);
      release.current();
    };
  }, []);

  async function toggle() {
    if (active) {
      release.current();
      setMode("idle");
      return;
    }
    setMode("requesting");
    let cancelled = false,
      stream: MediaStream | undefined,
      context: AudioContext | undefined;
    const stop = () => {
      if (cancelled) return;
      cancelled = true;
      analyser.current = null;
      stream?.getTracks().forEach((track) => track.stop());
      void context?.close();
      clearTimeout(timeout);
      window.removeEventListener("pagehide", finish);
    };
    function finish() {
      stop();
      setMode("idle");
    }
    const timeout = setTimeout(finish, 20000);
    window.addEventListener("pagehide", finish);
    release.current = stop;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (cancelled) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      context = new AudioContext();
      const node = context.createAnalyser();
      node.fftSize = 512;
      context.createMediaStreamSource(stream).connect(node);
      analyser.current = node;
      stream.getAudioTracks()[0].onended = finish;
      setMode("testing");
    } catch {
      if (!cancelled) {
        stop();
        setMode("blocked");
      }
    }
  }
  return (
    <div className={styles.mic}>
      <canvas width="480" height="480" ref={canvas} aria-hidden="true" />
      <h2>
        Sam <span>AI interviewer</span>
      </h2>
      <button type="button" onClick={toggle} aria-pressed={active}>
        {active ? <Square size={13} /> : <Mic size={15} />}
        {mode === "requesting"
          ? "Cancel"
          : active
            ? "Stop test"
            : "Test microphone"}
      </button>
      {mode !== "idle" && (
        <p role="status">
          {mode === "blocked"
            ? "Check your microphone permissions and retry."
            : mode === "requesting"
              ? "Allow microphone access in your browser."
              : "Speak to move the dots. Audio stays on this device."}
        </p>
      )}
    </div>
  );
}
