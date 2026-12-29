import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { list, put } from "@vercel/blob";
import { cookies } from "next/headers";
import { siteOrigin } from "@/lib/account/server";
import { authorizeVoice } from "./authorize";
const cookie = "__Host-signal-demo";
export function demoEnabled() {
  const limit = Number(process.env.SIGNAL_DEMO_STARTS);
  const agent = process.env.SIGNAL_DEMO_AGENT_ID;
  return !!(
    process.env.SIGNAL_BETA_ACCOUNTS_ONLY !== "1" &&
    process.env.VERCEL &&
    process.env.BLOB_READ_WRITE_TOKEN &&
    process.env.ELEVENLABS_API_KEY &&
    agent &&
    agent !== process.env.NEXT_PUBLIC_ELEVENLABS_AGENT_ID &&
    Number.isInteger(limit) &&
    limit > 0 &&
    limit <= 100 &&
    (process.env.SIGNAL_DEMO_SALT?.length ?? 0) >= 32
  );
}
async function claim(prefix: string, limit: number) {
  const { blobs } = await list({ prefix, limit });
  const taken = new Set(blobs.map((b) => b.pathname));
  for (let i = 0; i < limit; i++) {
    const path = prefix + i + ".txt";
    if (taken.has(path)) continue;
    try {
      await put(path, "1", {
        access: "private",
        allowOverwrite: false,
        addRandomSuffix: false,
      });
      return true;
    } catch (error) {
      if (
        !(await list({ prefix: path, limit: 1 })).blobs.some(
          (b) => b.pathname === path,
        )
      )
        throw error;
    }
  }
  return false;
}
function unavailable(status = 503) {
  return Response.json(
    {
      error:
        status === 429
          ? "This network has used its demo or all demo spots are taken. Continue in writing or see Plans."
          : "Voice demos are unavailable. You can still practice in writing.",
    },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}
export async function demo(request: Request) {
  if (!demoEnabled() || request.headers.get("origin") !== siteOrigin())
    return unavailable(403);
  const ip = request.headers.get("x-vercel-forwarded-for")?.trim();
  if (!ip || !isIP(ip)) return unavailable(403);
  const jar = await cookies();
  if (jar.has(cookie)) return unavailable(429);
  const tag = createHmac("sha256", process.env.SIGNAL_DEMO_SALT!)
    .update(ip)
    .digest("hex");
  const limit = Number(process.env.SIGNAL_DEMO_STARTS);
  const agent = process.env.SIGNAL_DEMO_AGENT_ID!;
  try {
    if ((await list({ prefix: "demos/slots/", limit })).blobs.length >= limit)
      return unavailable(429);
    if (
      (await list({ prefix: "demos/network/" + tag + "/", limit: 1 })).blobs
        .length
    )
      return unavailable(429);
    const res = await fetch(
      "https://api.elevenlabs.io/v1/convai/agents/" + encodeURIComponent(agent),
      {
        headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY! },
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      },
    );
    if (!res.ok) return unavailable();
    const data = await res.json();
    const daily = data.platform_settings?.call_limits?.daily_limit;
    if (
      data.conversation_config?.conversation?.max_duration_seconds !== 300 ||
      data.platform_settings?.auth?.enable_auth !== true ||
      !Number.isInteger(daily) ||
      daily < 1 ||
      daily > limit
    )
      return unavailable();
    if (
      !(await claim("demos/network/" + tag + "/", 1)) ||
      !(await claim("demos/slots/", limit))
    )
      return unavailable(429);
    const voice = await authorizeVoice(agent);
    if (!voice.ok) return unavailable();
    jar.set(cookie, "1", {
      secure: true,
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 31536000,
    });
    return voice;
  } catch {
    return unavailable();
  }
}
