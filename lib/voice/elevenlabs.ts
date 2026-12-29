"use client";
import { Conversation } from "@elevenlabs/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { microphoneSupportError, microphoneStartupError } from "./microphone";
import type {
  VoiceProvider,
  TranscriptMessage,
  VoiceConnectionStatus,
} from "./types";

export function useElevenLabsProvider(
  preserveTranscript = false,
): VoiceProvider {
  const session = useRef<Conversation | null>(null);
  const generation = useRef(0);
  const pending = useRef(false);
  const messageId = useRef(0);
  const muted = useRef(false);
  const lastSpeech = useRef(0);
  const [status, setStatus] = useState<VoiceConnectionStatus>("disconnected");
  const [transcript, setTranscript] = useState<TranscriptMessage[]>([]);
  const [error, setError] = useState<string>();
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [volume, setVolume] = useState(1);
  const [hasAudio, setHasAudio] = useState(false);
  const [levels, setLevels] = useState({ input: 0, output: 0 });

  useEffect(
    () => () => {
      generation.current++;
      const active = session.current;
      session.current = null;
      void active?.endSession().catch(() => {});
    },
    [],
  );
  useEffect(() => {
    if (status !== "connected" || session.current?.type === "text") return;
    const timer = setInterval(() => {
      try {
        setLevels({
          input: session.current?.getInputVolume() ?? 0,
          output: session.current?.getOutputVolume() ?? 0,
        });
      } catch {
        /* The session may be closing. */
      }
    }, 200);
    return () => clearInterval(timer);
  }, [status]);

  const start = useCallback(
    async (
      prompt: string,
      firstMessage: string,
      startMuted = false,
      demo = false,
      textOnly = false,
    ) => {
      if (pending.current || session.current)
        throw new Error("A voice session is already starting or connected.");
      const supportError = microphoneSupportError(
        window.isSecureContext,
        typeof navigator.mediaDevices?.getUserMedia === "function",
      );
      if (!textOnly && supportError) throw new Error(supportError);
      const attempt = ++generation.current;
      const current = () => generation.current === attempt;
      pending.current = true;
      setError(undefined);
      setStatus("connecting");
      if (!preserveTranscript) setTranscript([]);
      setHasAudio(false);
      setIsSpeaking(false);
      setIsMuted(false);
      try {
        const response = await fetch(
          demo ? "/api/voice/session?demo=1" : "/api/voice/session",
          {
            method: "POST",
            signal: AbortSignal.timeout(15000),
          },
        );
        const data = await response.json();
        if (!response.ok)
          throw new Error(data.error || "Voice authorization failed.");
        // Use the client's real promise. This installed React hook's startSession
        // is fire-and-forget, so awaiting it cannot catch a rejected connection.
        const connected = await Conversation.startSession({
          signedUrl: data.signedUrl,
          connectionType: "websocket",
          textOnly,
          overrides: { agent: { prompt: { prompt }, firstMessage } },
          onStatusChange: ({ status }) => {
            if (current() && status === "connecting") setStatus("connecting");
          },
          onModeChange: ({ mode }) => {
            if (current()) setIsSpeaking(mode === "speaking");
          },
          onVadScore: ({ vadScore }) => {
            if (current() && vadScore > 0.5) lastSpeech.current = Date.now();
          },
          onAudio: () => {
            if (current()) setHasAudio(true);
          },
          onMessage: (message) => {
            if (!current() || !message.message) return;
            setTranscript((previous) => [
              ...previous,
              {
                id: `message-${messageId.current++}`,
                role: message.source === "user" ? "user" : "agent",
                text: message.message,
                timestamp: Date.now(),
              },
            ]);
          },
          onError: (message) => {
            if (current()) setError(message || "Voice connection failed.");
          },
          onDisconnect: (details) => {
            if (!current()) return;
            generation.current++;
            session.current = null;
            setStatus("disconnected");
            setIsSpeaking(false);
            if (details.reason !== "user")
              setError("Sam disconnected. Your workspace is still open.");
          },
        });
        if (!current()) {
          await connected.endSession();
          throw new Error("Voice startup was cancelled.");
        }
        session.current = connected;
        if (!textOnly && startMuted) connected.setMicMuted(true);
        muted.current = startMuted;
        lastSpeech.current = 0;
        setIsMuted(startMuted);
        if (!textOnly) connected.setVolume({ volume: 1 });
        setVolume(1);
        setStatus("connected");
      } catch (failure) {
        const normalized = microphoneStartupError(failure);
        if (current()) {
          setError(normalized.message);
          setStatus("disconnected");
        }
        throw normalized;
      } finally {
        pending.current = false;
      }
    },
    [preserveTranscript],
  );
  const end = useCallback(async () => {
    const active = session.current;
    generation.current++;
    session.current = null;
    try {
      await active?.endSession();
    } finally {
      setStatus("disconnected");
      setIsSpeaking(false);
      setIsMuted(false);
    }
  }, []);
  function activeSession() {
    if (!session.current)
      throw new Error("Connect Sam before sending a message.");
    return session.current;
  }
  const setMuted = useCallback((next: boolean) => {
    const active = session.current;
    if (!active) return;
    active.setMicMuted(next);
    muted.current = next;
    setIsMuted(next);
  }, []);
  const toggleMute = useCallback(() => setMuted(!muted.current), [setMuted]);
  return {
    status,
    recentlySpoke: () => Date.now() - lastSpeech.current < 1800,
    isSpeaking,
    transcript,
    error,
    start,
    end,
    isMuted,
    volume,
    hasAudio,
    inputLevel: levels.input,
    outputLevel: levels.output,
    enableAudio: async () => {
      activeSession().setVolume({ volume: 1 });
      setVolume(1);
      const audio = [...document.querySelectorAll("audio")].filter(
        (element) => element.srcObject instanceof MediaStream,
      );
      if (!audio.length)
        throw new Error(
          "Audio output is not ready. Reconnect Sam and try again.",
        );
      await Promise.all(
        audio.map((element) => {
          element.muted = false;
          element.volume = 1;
          return element.play();
        }),
      );
    },
    setVolume: (value) => {
      const next = Math.max(0, Math.min(1, value));
      activeSession().setVolume({ volume: next });
      setVolume(next);
    },
    sendMessage: (text) => {
      activeSession().sendUserMessage(text);
      setTranscript((previous) => [
        ...previous,
        {
          id: `typed-${messageId.current++}`,
          role: "user",
          text,
          timestamp: Date.now(),
        },
      ]);
    },
    sendContext: (text) => activeSession().sendContextualUpdate(text),
    toggleMute,
    setMuted,
  };
}
