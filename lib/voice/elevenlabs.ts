"use client";
import type { Hooks, SamSession } from "./gemini-client";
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
  const session = useRef<SamSession | null>(null);
  const consent = useRef<string>("");
  const [provider, setProvider] = useState<VoiceProvider["provider"]>();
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
      personalKey?: string,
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
        const hooks: Hooks = {
          current,
          speaking: (value) => {
            if (current()) setIsSpeaking(value);
          },
          speech: () => {
            if (current()) lastSpeech.current = Date.now();
          },
          audio: () => {
            if (current()) setHasAudio(true);
          },
          message: (role, text) => {
            if (!current() || !text) return;
            const id = "message-" + messageId.current++;
            setTranscript((previous) => [
              ...previous,
              { id, role, text, timestamp: Date.now() },
            ]);
          },
          ended: (reason) => {
            if (!current()) return;
            generation.current++;
            session.current = null;
            setStatus("disconnected");
            setIsSpeaking(false);
            setError(reason);
          },
        };
        async function authorize(backup?: string) {
          const headers = new Headers();
          if (consent.current) headers.set("x-signal-google", consent.current);
          if (backup) headers.set("x-signal-backup", backup);
          const url =
            "/api/voice/session" +
            (demo ? "?demo=1" : textOnly ? "?mode=chat" : "");
          const response = await fetch(url, {
            method: "POST",
            headers,
            signal: AbortSignal.timeout(26000),
          });
          if (response.status === 428 && !consent.current && current()) {
            consent.current = window.confirm(
              "Allow Google Gemini for Sam chat and backup voice in this room? Google may receive your audio, messages, interview question and shared workspace. Choose OK only if you’re 18 or older and agree. Cancel keeps ElevenLabs only.",
            )
              ? "allowed"
              : "declined";
            headers.set("x-signal-google", consent.current);
            const retry = await fetch(url, {
              method: "POST",
              headers,
              signal: AbortSignal.timeout(26000),
            });
            const result = await retry.json();
            if (!retry.ok) throw Error(result.error || "Sam is unavailable.");
            return result;
          }
          const data = await response.json();
          if (!response.ok) throw Error(data.error || "Sam is unavailable.");
          return data;
        }
        async function personal(key: string) {
          try {
            const { googleVoice } = await import("./live-token");
            return await googleVoice(key);
          } catch {
            throw Error(
              "Google couldn’t start a personal session. Check your Gemini key and Live access.",
            );
          }
        }
        let data = personalKey
          ? await personal(personalKey)
          : await authorize();
        personalKey = undefined;
        if (!current()) return;
        let connected: SamSession | undefined;
        if (data.signedUrl) {
          setProvider("ElevenLabs");
          let abandoned = false,
            ready = false;
          try {
            connected = await Conversation.startSession({
              signedUrl: data.signedUrl,
              connectionType: "websocket",
              textOnly,
              overrides: { agent: { prompt: { prompt }, firstMessage } },
              onModeChange: ({ mode }) => {
                if (!abandoned) hooks.speaking(mode === "speaking");
              },
              onVadScore: ({ vadScore }) => {
                if (!abandoned && vadScore > 0.5) hooks.speech();
              },
              onAudio: () => {
                if (!abandoned) hooks.audio();
              },
              onMessage: (m) => {
                if (!abandoned)
                  hooks.message(
                    m.source === "user" ? "user" : "agent",
                    m.message,
                  );
              },
              onError: (message) => {
                if (!abandoned && current() && ready)
                  setError(message || "Sam disconnected.");
              },
              onDisconnect: (details) => {
                if (!abandoned && ready)
                  hooks.ended(
                    details.reason === "user"
                      ? ""
                      : "Sam disconnected. Your workspace is still open.",
                  );
              },
            });
            ready = true;
          } catch (error) {
            abandoned = true;
            if (
              !current() ||
              !data.backup ||
              textOnly ||
              demo ||
              (error instanceof DOMException &&
                [
                  "NotAllowedError",
                  "NotFoundError",
                  "NotReadableError",
                  "SecurityError",
                ].includes(error.name))
            )
              throw error;
            data = await authorize(data.backup);
          }
        }
        if (!connected) {
          if (!current()) return;
          const google = await import("./gemini-client");
          if (!current()) return;
          if (data.provider === "google-chat" && textOnly) {
            setProvider("Gemini Chat");
            connected = google.chatSession(
              data.ticket,
              prompt,
              firstMessage,
              hooks,
            );
          } else if (data.provider === "gemini" && !textOnly) {
            setProvider("Gemini Live");
            connected = await google.liveSession(
              data.token,
              data.model,
              prompt,
              firstMessage,
              startMuted,
              hooks,
            );
          } else throw Error("Invalid Sam connection.");
        }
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
    provider,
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
      const resume = activeSession().resumeAudio;
      if (resume) return resume();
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
