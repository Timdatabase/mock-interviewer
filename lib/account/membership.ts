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
