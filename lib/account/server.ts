import { billingEnabled, hasPro } from "./billing";
import { membership, betaCapacity } from "./membership";
import {
  codesEnabled,
  usingInvites,
  invitation,
  inviteCookie,
} from "./invites";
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
  if (codesEnabled()) {
    const id = invitation((await cookies()).get(inviteCookie)?.value ?? "");
    if (id) return { state: "member", id, invite: true } as const;
    if (usingInvites()) return { state: "guest", invite: true } as const;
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
  if (!user.email || !user.email_confirmed_at)
    return { state: "waiting" } as const;
  let beta =
    process.env.SIGNAL_BETA_ACCOUNTS_ONLY !== "1" &&
    invited.includes(user.email.toLowerCase());
  let pro = false;
  let customer = false;
  if (
    process.env.SIGNAL_BETA_ACCOUNTS_ONLY === "1" ||
    betaCapacity() ||
    billingEnabled() ||
    process.env.SIGNAL_MEMBERSHIPS === "1"
  ) {
    const row = await membership(user.id);
    beta = beta || row.beta;
    if (row.customer && billingEnabled()) {
      customer = true;
      pro = await hasPro(row.customer).catch(() => false);
    }
  }
  return {
    state: beta || pro ? ("member" as const) : ("waiting" as const),
    id: user.id,
    pro,
    beta,
    customer,
  };
}
