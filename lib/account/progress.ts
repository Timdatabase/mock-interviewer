import { createHash } from "node:crypto";
export function historyOwner(id: string) {
  return createHash("sha256")
    .update("signal-history:" + id)
    .digest("hex");
}
