import { GoogleGenAI, Modality } from "@google/genai";
export const liveModel = "gemini-live-1";
export async function googleVoice(apiKey: string) {
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { apiVersion: "v1beta", timeout: 8000 },
  });
  const now = Date.now();
  const token = await ai.authTokens.create({
    config: {
      uses: 1,
      newSessionExpireTime: new Date(now + 60000).toISOString(),
      expireTime: new Date(now + 600000).toISOString(),
      liveConnectConstraints: {
        model: liveModel,
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
        },
      },
    },
  });
  if (!token.name?.startsWith("auth_tokens/"))
    throw Error("Session unavailable");
  return { provider: "gemini", token: token.name, model: liveModel };
}
