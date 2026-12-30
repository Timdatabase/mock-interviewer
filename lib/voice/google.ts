export { googleVoice } from "./live-token";
export async function lowBalance() {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) return true;
  try {
    const response = await fetch(
      "https://api.elevenlabs.io/v1/user/subscription",
      {
        headers: { "xi-api-key": key },
        cache: "no-store",
        signal: AbortSignal.timeout(1800),
      },
    );
    if (!response.ok) return null;
    const { character_count: used, character_limit: limit } =
      await response.json();
    return typeof used === "number" && limit > 0 ? used >= limit * 0.8 : null;
  } catch {
    return null;
  }
}
