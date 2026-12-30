// Opt-in release check. Do not log provider errors, credentials, or model output.
if (process.env.SIGNAL_VERIFY_GEMINI === "1") {
  const { GoogleGenAI, Modality } = await import("@google/genai");
  const { googleVoice } = await import("../lib/voice/live-token.ts");
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw Error("Gemini verification: missing server key");
  let stage = "chat",
    live;
  const timer = setTimeout(() => {
    console.error("Gemini check timed out at " + stage);
    process.exit(1);
  }, 40000);
  try {
    const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: 18000 } });
    const result = await ai.models.generateContent({
      model: "gemini-3.1-flash-lite",
      contents: "Reply with only the word ready.",
      config: { maxOutputTokens: 500 },
    });
    if (!result.text?.trim()) throw Error();
    console.log("Signal Gemini chat verified");
    stage = "session token";
    const { token, model } = await googleVoice(apiKey);
    console.log("Signal Gemini session token verified");
    stage = "live connection";
    const client = new GoogleGenAI({
      apiKey: token,
      httpOptions: { apiVersion: "v1beta" },
    });
    let accept, reject;
    const received = new Promise((resolve, fail) => {
      accept = resolve;
      reject = fail;
    });
    received.catch(() => {});
    live = await client.live.connect({
      model,
      config: {
        responseModalities: [Modality.AUDIO],
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        systemInstruction: "You are Sam, the mock interviewer.",
      },
      callbacks: {
        onmessage: ({ serverContent }) => {
          if (
            serverContent?.modelTurn?.parts?.some(
              (p) =>
                p.inlineData?.mimeType?.startsWith("audio/pcm") &&
                p.inlineData.data,
            )
          )
            accept();
        },
        onerror: () => reject(Error()),
        onclose: (e) => reject({ status: e.code }),
      },
    });
    stage = "audio";
    live.sendRealtimeInput({ text: "Say only the word ready." });
    await received;
    console.log("Signal Gemini Live audio verified");
  } catch (err) {
    const status = Number(err?.status);
    console.error(
      "Signal Gemini check failed at " +
        stage +
        (Number.isInteger(status) ? " (status " + status + ")" : ""),
    );
    process.exitCode = 1;
  } finally {
    clearTimeout(timer);
    live?.close();
  }
}
