import { get, put } from "@vercel/blob";
import { empty, type Ledger } from "./ledger";
import { createHash } from "node:crypto";
export function identifier(id: string) {
  return createHash("sha256").update(id).digest("hex");
}
function path(now: number) {
  return "usage/sam/" + new Date(now).toISOString().slice(0, 7) + ".json";
}
export async function read(now: number) {
  const result = await get(path(now), { access: "private", useCache: false });
  if (!result)
    return { ledger: empty(new Date(now).toISOString().slice(0, 10)) };
  if (result.statusCode !== 200) throw Error("Usage unavailable");
  const ledger: Ledger = await new Response(result.stream).json();
  if (!Number.isSafeInteger(ledger.spent) || ledger.spent < 0)
    throw Error("Invalid usage record");
  return { ledger, etag: result.blob.etag };
}
// Update daily and monthly limits together. A concurrent write requires a
// fresh read and a new decision before any credential can be issued.
export async function update<T>(now: number, fn: (ledger: Ledger) => T) {
  for (let i = 0; i < 5; i++) {
    const { ledger, etag } = await read(now);
    const previous = JSON.stringify(ledger);
    const value = fn(ledger);
    if (previous === JSON.stringify(ledger)) return value;
    try {
      await put(path(now), JSON.stringify(ledger), {
        access: "private",
        contentType: "application/json",
        addRandomSuffix: false,
        allowOverwrite: !!etag,
        ...(etag ? { ifMatch: etag } : {}),
      });
      return value;
    } catch (error) {
      if (i === 4 || (await read(now)).etag === etag) throw error;
    }
  }
  throw Error("Usage unavailable");
}
