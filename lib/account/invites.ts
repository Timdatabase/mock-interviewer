import { createHash } from "node:crypto";

export const inviteCookie = "__Host-signal-beta";

export function usingInvites() {
  return (
    Boolean(process.env.SIGNAL_INVITE_HASHES?.trim()) &&
    !process.env.SUPABASE_URL
  );
}

export function invitation(code: string) {
  if (!/^[0-9a-f]{32}$/.test(code)) return null;
  const digest = createHash("sha256").update(code).digest("hex");
  const allowed = process.env.SIGNAL_INVITE_HASHES?.split(",") ?? [];
  return allowed.includes(digest) ? "beta-" + digest.slice(0, 20) : null;
}
