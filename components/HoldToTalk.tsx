"use client";

import { useEffect, useRef, useState } from "react";

export default function HoldToTalk({
  setMuted,
}: {
  setMuted: (muted: boolean) => void;
}) {
  const source = useRef<"pointer" | "keyboard" | null>(null);
  const [holding, setHolding] = useState(false);

  function begin(input: NonNullable<typeof source.current>) {
    if (source.current) return;
    source.current = input;
    setMuted(false);
    setHolding(true);
  }

  function release(input?: typeof source.current) {
    if (!source.current || (input && source.current !== input)) return;
    source.current = null;
    setMuted(true);
    setHolding(false);
  }

  useEffect(() => {
    function onBlur() {
      if (source.current) {
        source.current = null;
        setMuted(true);
        setHolding(false);
      }
    }
    function onVisibilityChange() {
      if (document.hidden) onBlur();
    }
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (source.current) {
        source.current = null;
        setMuted(true);
      }
    };
  }, [setMuted]);

  return (
    <button
      className="secondary hold-to-talk"
      type="button"
      aria-label="Hold to talk"
      aria-pressed={holding}
      onPointerDown={(event) => {
        if (event.button !== 0 || !event.isPrimary) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        begin("pointer");
      }}
      onPointerUp={() => release("pointer")}
      onPointerCancel={() => release("pointer")}
      onLostPointerCapture={() => release("pointer")}
      onKeyDown={(event) => {
        if (event.key !== " " && event.key !== "Enter") return;
        event.preventDefault();
        if (!event.repeat) begin("keyboard");
      }}
      onKeyUp={(event) => {
        if (event.key !== " " && event.key !== "Enter") return;
        event.preventDefault();
        release("keyboard");
      }}
      onBlur={() => release()}
    >
      {holding ? "Talking…" : "Hold to talk"}
    </button>
  );
}
