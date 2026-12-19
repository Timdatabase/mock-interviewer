import { usingInvites, invitation, inviteCookie } from "./invites";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export function siteOrigin() {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const configured = process.env.SIGNAL_ORIGIN || (host && "https://" + host);
  if (configured) return new URL(configured).origin;
  if (!process.env.VERCEL) return "http://localhost:3000";
  throw Error("Missing Signal origin");
}

export function localPractice() {
  return (
    !process.env.VERCEL &&
    !process.env.SUPABASE_URL &&
    siteOrigin() === "http://localhost:3000" &&
    (process.env.NODE_ENV === "development" ||
      process.env.SIGNAL_LOCAL_ONLY === "1")
  );
}

export async function accountClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw Error("Missing account configuration");
  const jar = await cookies();
  return createServerClient(url, key, {
    cookieOptions: {
      httpOnly: true,
      secure: siteOrigin().startsWith("https:"),
      sameSite: "lax",
    },
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (entries) => {
        for (const { name, value, options } of entries)
          jar.set(name, value, options);
      },
    },
  });
}

export async function identity() {
  if (usingInvites()) {
    const id = invitation((await cookies()).get(inviteCookie)?.value ?? "");
    return id
      ? ({ state: "member", id, invite: true } as const)
      : ({ state: "guest", invite: true } as const);
  }
  if (localPractice()) return { state: "local" } as const;
  const client = await accountClient();
  const {
    data: { user },
    error,
  } = await client.auth.getUser();
  if (error || !user) return { state: "guest" } as const;
  const invited = (process.env.SIGNAL_BETA_EMAILS || "")
    .toLowerCase()
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  if (
    !user.email ||
    !user.email_confirmed_at ||
    !invited.includes(user.email.toLowerCase())
  )
    return { state: "waiting" } as const;
  return { state: "member", id: user.id } as const;
}
