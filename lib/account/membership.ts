import { createClient } from "@supabase/supabase-js";
export function admin() {
  return createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  );
}
export function betaCapacity() {
  const n = Number(process.env.SIGNAL_BETA_CAPACITY);
  return Number.isInteger(n) && n > 0 && n <= 10000 ? n : 0;
}
// Advisory only. join_signal_beta serializes admissions and checks capacity again.
export async function betaAvailability() {
  const capacity = betaCapacity();
  if (!process.env.SUPABASE_URL || !capacity)
    return { state: "paused" } as const;
  try {
    const { count, error } = await admin()
      .from("signal_accounts")
      .select("account_id", { head: true, count: "exact" })
      .not("beta_since", "is", null);
    if (error || count === null) throw Error("Missing count");
    if (count >= capacity) return { state: "full", capacity } as const;
    return { state: "open", capacity, remaining: capacity - count } as const;
  } catch {
    return { state: "unavailable" } as const;
  }
}
export async function membership(id: string) {
  const { data, error } = await admin()
    .from("signal_accounts")
    .select("beta_since,stripe_test_customer")
    .eq("account_id", id)
    .maybeSingle();
  if (error) throw Error("Could not check account");
  return {
    beta: !!data?.beta_since,
    customer: data?.stripe_test_customer as string | undefined,
  };
}
