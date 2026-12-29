import { createHash } from "node:crypto";

export const inviteCookie = "__Host-signal-beta";

export function codesEnabled() {
  return (
    process.env.SIGNAL_BETA_ACCOUNTS_ONLY !== "1" &&
    Boolean(process.env.SIGNAL_INVITE_HASHES?.trim())
  );
}
export function usingInvites() {
  return codesEnabled() && !process.env.SUPABASE_URL;
}

export function invitation(code: string) {
  if (!codesEnabled() || !/^[0-9a-f]{32}$/.test(code)) return null;
  const digest = createHash("sha256").update(code).digest("hex");
  const allowed = process.env.SIGNAL_INVITE_HASHES?.split(",") ?? [];
  return allowed.includes(digest) ? "beta-" + digest.slice(0, 20) : null;
}
