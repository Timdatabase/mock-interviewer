export type VoiceConnectionStatus =
  "disconnected" | "connecting" | "connected" | "error";
export type TranscriptRole = "user" | "agent";

export interface TranscriptMessage {
  id: string;
  role: TranscriptRole;
  text: string;
  timestamp: number;
}

export interface VoiceProvider {
  status: VoiceConnectionStatus;
  provider?: "Gemini Live" | "Gemini Chat" | "ElevenLabs";
  isSpeaking: boolean;
  recentlySpoke: () => boolean;
  transcript: TranscriptMessage[];
  error?: string;
  start: (
    prompt: string,
    firstMessage: string,
    startMuted?: boolean,
    demo?: boolean,
    textOnly?: boolean,
    personalKey?: string,
  ) => Promise<void>;
  sendMessage: (text: string) => void;
  sendContext: (text: string) => void;
  end: () => Promise<void>;
  toggleMute: () => void;
  setMuted: (muted: boolean) => void;
  isMuted: boolean;
  volume: number;
  setVolume: (volume: number) => void;
  hasAudio: boolean;
  enableAudio: () => Promise<void>;
  inputLevel: number;
  outputLevel: number;
}
