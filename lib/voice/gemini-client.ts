import { GoogleGenAI, Modality, type Session } from "@google/genai";
import type { TranscriptRole } from "./types";
export interface SamSession {
  type: "voice" | "text";
  endSession(): Promise<void>;
  getInputVolume(): number;
  getOutputVolume(): number;
  setMicMuted(muted: boolean): void;
  setVolume(options: { volume: number }): void;
  sendUserMessage(text: string): void;
  sendContextualUpdate(text: string): void;
  resumeAudio?: () => Promise<void>;
}
export type Hooks = {
  current: () => boolean;
  message: (role: TranscriptRole, text: string) => void;
  speaking: (active: boolean) => void;
  speech: () => void;
  audio: () => void;
  ended: (reason: string) => void;
};
export function chatSession(
  ticket: string,
  prompt: string,
  opening: string,
  h: Hooks,
): SamSession {
  let history = "",
    context = "",
    busy = false,
    closed = false;
  const controller = new AbortController();
  queueMicrotask(() => {
    if (h.current() && !closed) h.message("agent", opening);
  });
  const timer = setTimeout(() => {
    if (!closed) {
      void endSession();
      h.ended("Chat ended after 10 minutes. Your transcript is still here.");
    }
  }, 600000);
  async function endSession() {
    closed = true;
    clearTimeout(timer);
    controller.abort();
  }
  async function send(text: string) {
    try {
      const response = await fetch("/api/voice/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(22000),
        ]),
        body: JSON.stringify({
          ticket,
          message: [
            prompt.slice(0, 5000),
            opening.slice(0, 500),
            history.slice(-4000),
            context.slice(0, 6000),
            "Candidate: " + text.slice(0, 8000),
          ].join("\n"),
        }),
      });
      if (response.status === 429) {
        await endSession();
        h.ended("Chat limit reached. Continue in writing or start a new chat.");
        return;
      }
      if (!response.ok) throw Error();
      const { text: reply } = await response.json();
      if (!closed && h.current()) {
        history += "\nCandidate: " + text + "\nSam: " + reply;
        h.message("agent", reply);
      }
    } catch {
      if (!closed) {
        await endSession();
        h.ended(
          "Chat disconnected. Your notes and conversation are still here.",
        );
      }
    } finally {
      busy = false;
    }
  }
  return {
    type: "text",
    endSession,
    getInputVolume: () => 0,
    getOutputVolume: () => 0,
    setMicMuted() {},
    setVolume() {},
    sendContextualUpdate(value) {
      context = value;
    },
    sendUserMessage(text) {
      if (busy || closed) throw Error("Wait for Sam’s reply.");
      busy = true;
      void send(text);
    },
  };
}

export async function liveSession(
  token: string,
  model: string,
  prompt: string,
  opening: string,
  muted: boolean,
  h: Hooks,
): Promise<SamSession> {
  const audio = new AudioContext({ sampleRate: 16000 });
  const gain = audio.createGain();
  gain.connect(audio.destination);
  const playing = new Set<AudioBufferSourceNode>();
  let stream: MediaStream | undefined,
    mic: AudioWorkletNode | undefined,
    live: Session | undefined,
    timer: ReturnType<typeof setTimeout> | undefined;
  let closed = false,
    next = 0,
    level = 0,
    input = "",
    output = "",
    context = "";
  function flush() {
    if (input.trim()) h.message("user", input.trim());
    if (output.trim()) h.message("agent", output.trim());
    input = "";
    output = "";
  }
  function interrupt() {
    for (const source of playing) source.stop();
    playing.clear();
    next = 0;
    h.speaking(false);
  }
  async function endSession() {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    interrupt();
    stream?.getTracks().forEach((track) => track.stop());
    mic?.disconnect();
    mic?.port.close();
    live?.close();
    await audio.close().catch(() => {});
  }
  function disconnect(reason: string) {
    if (!closed && live) {
      flush();
      void endSession();
      h.ended(reason);
    }
  }
  function play(data: string) {
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    if (!bytes.length || bytes.length % 2) return;
    const samples = new Int16Array(bytes.buffer);
    const buffer = audio.createBuffer(1, samples.length, 24000);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) channel[i] = samples[i] / 32768;
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.connect(gain);
    playing.add(source);
    h.audio();
    h.speaking(true);
    source.onended = () => {
      playing.delete(source);
      source.disconnect();
      if (!playing.size && !closed) h.speaking(false);
    };
    next = Math.max(audio.currentTime, next);
    source.start(next);
    next += buffer.duration;
  }
  function setMicMuted(value: boolean) {
    muted = value;
    level = 0;
    stream?.getAudioTracks().forEach((track) => {
      track.enabled = !muted;
    });
    if (muted) live?.sendRealtimeInput({ audioStreamEnd: true });
  }
  try {
    await audio.resume();
    await audio.audioWorklet.addModule("/sam-mic.js");
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        channelCount: 1,
      },
    });
    if (!h.current()) throw Error();
    setMicMuted(muted);
    mic = new AudioWorkletNode(audio, "sam-mic");
    const ai = new GoogleGenAI({
      apiKey: token,
      httpOptions: { apiVersion: "v1beta" },
    });
    const connect = ai.live.connect({
      model,
      config: {
        responseModalities: [Modality.AUDIO],
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        systemInstruction: prompt.slice(0, 15000),
      },
      callbacks: {
        onmessage: ({ serverContent: c }) => {
          if (!c || closed || !h.current()) return;
          if (c.interrupted) {
            interrupt();
            flush();
          }
          input += c.inputTranscription?.text ?? "";
          output += c.outputTranscription?.text ?? "";
          for (const part of c.modelTurn?.parts ?? [])
            if (
              part.inlineData?.data &&
              part.inlineData.mimeType?.startsWith("audio/pcm")
            )
              play(part.inlineData.data);
          if (c.turnComplete) flush();
        },
        onerror: () =>
          disconnect("Gemini Live disconnected. You can continue in writing."),
        onclose: () =>
          disconnect("The voice session ended. Your transcript is still here."),
      },
    });
    void connect.then(
      (session) => {
        if (closed) session.close();
      },
      () => {},
    );
    live = await Promise.race([
      connect,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(Error()), 12000);
      }),
    ]);
    clearTimeout(timer);
    if (!h.current()) throw Error();
    timer = setTimeout(
      () => disconnect("Voice ended after 10 minutes. Continue in writing."),
      600000,
    );
    mic.port.onmessage = ({ data }: MessageEvent<Int16Array>) => {
      if (closed || muted || !live || !h.current()) return;
      let peak = 0;
      for (const sample of data) peak = Math.max(peak, Math.abs(sample));
      level = peak / 32768;
      if (level > 0.06) h.speech();
      try {
        live.sendRealtimeInput({
          audio: {
            data: btoa(String.fromCharCode(...new Uint8Array(data.buffer))),
            mimeType: "audio/pcm;rate=16000",
          },
        });
      } catch {
        disconnect("Audio disconnected. Your workspace is still here.");
      }
    };
    audio.createMediaStreamSource(stream).connect(mic);
    mic.connect(audio.destination);
    live.sendRealtimeInput({
      text: "Begin the interview with this greeting: " + opening,
    });
    return {
      type: "voice",
      endSession,
      setMicMuted,
      getInputVolume: () => level,
      getOutputVolume: () => (playing.size ? 0.5 : 0),
      setVolume: ({ volume }) => {
        gain.gain.value = volume;
      },
      resumeAudio: () => audio.resume(),
      sendContextualUpdate(value) {
        context = value.slice(0, 6000);
      },
      sendUserMessage(text) {
        live?.sendRealtimeInput({
          text: context + "\nCandidate: " + text.slice(0, 8000),
        });
        context = "";
      },
    };
  } catch (error) {
    await endSession();
    if (error instanceof DOMException) throw error;
    throw Error(
      "Couldn’t start Gemini Live. Continue in writing or try Sam chat.",
    );
  }
}
