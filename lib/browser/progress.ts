import { createStore, values, del, set } from "idb-keyval";
import type { SessionRecord } from "../interview/progress";

export async function progressStore() {
  const response = await fetch("/auth/status", { cache: "no-store" });
  const { id, state } = await response.json();
  const owner = id || (["local", "guest"].includes(state) ? state : null);
  if (!response.ok || !owner) throw Error("History unavailable");
  const store = createStore("signal-progress-v1-" + owner, "sessions");
  return {
    guest: owner === "guest",
    save: (record: SessionRecord) => set(record.id, record, store),
    remove: (key: string) => del(key, store),
    list: async () =>
      (await values<SessionRecord>(store)).sort((a, b) => b.date - a.date),
  };
}
export type ProgressStore = Awaited<ReturnType<typeof progressStore>>;
