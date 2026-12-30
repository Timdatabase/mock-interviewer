import { demo } from "@/lib/voice/demo";
import { identity, siteOrigin } from "@/lib/account/server";
import { authorizeVoice } from "@/lib/voice/authorize";
import { googleVoice, lowBalance } from "@/lib/voice/google";
import { reserve } from "@/lib/voice/ledger";
import { identifier, update } from "@/lib/voice/store";
export const maxDuration = 35;
function reply(body: object, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
export async function POST(request: Request) {
  const params = new URL(request.url).searchParams;
  if (params.get("demo") === "1") return demo(request);
  if (request.headers.get("origin") !== siteOrigin())
    return reply({ error: "Open Signal on its main site." }, 403);
  try {
    const account = await identity();
    if (account.state === "local") return authorizeVoice();
    if (account.state !== "member")
      return reply(
        {
          error:
            account.state === "guest"
              ? "Sign in to use Sam."
              : "This account isn’t in the beta.",
        },
        403,
      );
    if (
      process.env.SIGNAL_GEMINI_ENABLED === "1" &&
      process.env.GEMINI_API_KEY &&
      !request.headers.has("x-signal-google")
    )
      return reply({ consent: true }, 428);
    const googleKey =
      process.env.SIGNAL_GEMINI_ENABLED === "1" &&
      request.headers.get("x-signal-google") === "allowed"
        ? process.env.GEMINI_API_KEY?.trim()
        : undefined;
    const text = params.get("mode") === "chat";
    const backup = request.headers.get("x-signal-backup") || undefined;
    const google = !!googleKey;
    const low = google && !text && !backup ? await lowBalance() : false;
    const now = Date.now(),
      ticket = crypto.randomUUID();
    const info = {
      user: identifier(account.id),
      text,
      pro: "pro" in account && account.pro === true,
      google,
      low: low === true,
      ticket,
      now,
      backup,
    };
    const route = await update(now, (l) => reserve(l, info));
    if (route === "daily")
      return reply(
        {
          error:
            "Daily " +
            (text ? "chat" : "voice") +
            " limit reached. Try again after midnight UTC or continue in writing.",
        },
        429,
      );
    if (route === "budget")
      return reply(
        {
          error:
            "Sam’s monthly beta allowance is used up. Written practice is still available.",
        },
        429,
      );
    if (route === "expired")
      return reply(
        { error: "The backup request expired. Continue in writing." },
        403,
      );
    if (route === "chat") return reply({ provider: "google-chat", ticket });
    if (route === "gemini") return reply(await googleVoice(googleKey!));
    const primary = await authorizeVoice();
    if (!googleKey || text) return primary;
    if (primary.ok) return reply({ ...(await primary.json()), backup: ticket });
    // An authorization error doesn't consume another user start. Reserve
    // Gemini separately because a timed-out provider may still bill us.
    const at = Date.now();
    const fallback = await update(at, (l) =>
      reserve(l, { ...info, now: at, backup: ticket }),
    );
    if (fallback !== "gemini")
      return reply(
        { error: "Voice is unavailable. Try text chat or written practice." },
        503,
      );
    return reply(await googleVoice(googleKey));
  } catch {
    return reply(
      {
        error:
          "Sam is unavailable. Your workspace is safe. Continue in writing or try again later.",
      },
      503,
    );
  }
}
