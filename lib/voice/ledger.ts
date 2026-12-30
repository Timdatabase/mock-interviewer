// All amounts are estimated reservations in US cents, never invoice totals.
export const cost = { eleven: 100, elevenChat: 30, gemini: 50, chat: 20 };
export type Route = keyof typeof cost;
export type Ledger = {
  spent: number;
  counts: Record<Route, number>;
  day: string;
  users: Record<string, { voice: number; chat: number }>;
  tickets: Record<
    string,
    {
      user: string;
      expires: number;
      remaining: number;
      mode: "chat" | "backup";
    }
  >;
};
export function empty(day: string): Ledger {
  return {
    spent: 0,
    counts: { eleven: 0, elevenChat: 0, gemini: 0, chat: 0 },
    day,
    users: {},
    tickets: {},
  };
}
export function budget() {
  const amount = Number(process.env.SIGNAL_SAM_BUDGET_CENTS ?? 2500);
  if (!Number.isSafeInteger(amount) || amount < 0)
    throw Error("Invalid Sam budget");
  return amount;
}
export function choose(
  l: Ledger,
  text: boolean,
  google: boolean,
  low: boolean,
  limit = budget(),
): Route {
  if (text) return google ? "chat" : "elevenChat";
  if (
    google &&
    (low || l.spent >= limit * 0.8 || l.spent + cost.eleven > limit)
  )
    return "gemini";
  return "eleven";
}
export type RequestInfo = {
  user: string;
  text: boolean;
  pro: boolean;
  google: boolean;
  low: boolean;
  ticket: string;
  now: number;
  backup?: string;
};
export function reserve(l: Ledger, r: RequestInfo, limit = budget()) {
  const day = new Date(r.now).toISOString().slice(0, 10);
  if (day < l.day) return "expired";
  if (day !== l.day) {
    l.day = day;
    l.users = {};
  }
  for (const [key, t] of Object.entries(l.tickets))
    if (t.expires <= r.now) delete l.tickets[key];
  const u = (l.users[r.user] ??= { voice: 0, chat: 0 });
  const kind = r.text ? "chat" : "voice";
  const route = r.backup ? "gemini" : choose(l, r.text, r.google, r.low, limit);
  if (r.backup) {
    const t = l.tickets[r.backup];
    if (!r.google || r.text || !t || t.mode !== "backup" || t.user !== r.user)
      return "expired";
    delete l.tickets[r.backup];
  } else if (u[kind] >= (r.pro ? (r.text ? 3 : 2) : r.text ? 2 : 1))
    return "daily";
  if (l.spent + cost[route] > limit) return "budget";
  if (!r.backup) u[kind]++;
  l.spent += cost[route];
  l.counts[route]++;
  if (route === "chat" || (route === "eleven" && r.google)) {
    const chat = route === "chat";
    l.tickets[r.ticket] = {
      user: r.user,
      expires: r.now + (chat ? 600000 : 60000),
      remaining: chat ? 10 : 1,
      mode: chat ? "chat" : "backup",
    };
  }
  return route;
}
export function spendTurn(
  l: Ledger,
  user: string,
  ticket: string,
  now: number,
) {
  const t = l.tickets[ticket];
  if (
    !t ||
    t.user !== user ||
    t.mode !== "chat" ||
    t.expires <= now ||
    !t.remaining
  )
    return false;
  t.remaining--;
  return true;
}
