import { createStore, values, del, set } from "idb-keyval";
import type { SessionRecord } from "../interview/progress";
export async function progressStore() {
  const response = await fetch("/auth/status", { cache: "no-store" });
  const { id, state, sync, evaluation } = await response.json();
  const owner = id || (["local", "guest"].includes(state) ? state : null);
  if (!response.ok || !owner) throw Error("History unavailable");
  const local = createStore("signal-progress-v1-" + owner, "sessions");
  const cloud = !!(sync && id);
  async function api(query: string, method = "GET", record?: SessionRecord) {
    const response = await fetch("/api/progress" + query, {
      method,
      cache: "no-store",
      headers: { "x-signal-owner": owner, "Content-Type": "application/json" },
      body: record ? JSON.stringify(record) : undefined,
    });
    if (!response.ok)
      throw Error(
        response.status === 413 ? "Session too large" : "Sync failed",
      );
    return response.json();
  }
  // Serialize changes so a slow response cannot overwrite a later rating.
  let pending = Promise.resolve();
  const localOnly = new Set<string>();
  return {
    guest: owner === "guest",
    cloud,
    evaluation: !!evaluation,
    localOnly,
    save(record: SessionRecord) {
      if (!cloud) return set(record.id, record, local);
      pending = pending
        .catch(() => {})
        .then(async () => {
          await api("", "PUT", record);
        });
      return pending;
    },
    async upload(record: SessionRecord) {
      await api("", "PUT", record);
      await del(record.id, local);
      localOnly.delete(record.id);
    },
    async remove(key: string) {
      if (cloud && !localOnly.has(key))
        await api("?id=" + encodeURIComponent(key), "DELETE");
      await del(key, local);
      localOnly.delete(key);
    },
    async list() {
      const items = new Map<string, SessionRecord>();
      if (cloud) {
        let offset: number | null = 0;
        while (offset !== null) {
          const page: { rows: SessionRecord[]; next: number | null } =
            await api("?offset=" + offset);
          for (const row of page.rows) items.set(row.id, row);
          offset = page.next;
        }
      }
      const old = await values<SessionRecord>(local).catch((e) => {
        if (!cloud) throw e;
        return [];
      });
      for (const row of old)
        if (!items.has(row.id)) {
          items.set(row.id, row);
          localOnly.add(row.id);
        }
      return [...items.values()].sort((a, b) => b.date - a.date);
    },
  };
}
export type ProgressStore = Awaited<ReturnType<typeof progressStore>>;
