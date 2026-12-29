import { reserveAttempt } from "./budget";
import { createClient } from "@supabase/supabase-js";
import { identity, siteOrigin } from "./server";

export async function checkAccess(
  request: Request,
  feature: "voice" | "assistant" | "screen",
) {
  try {
    const account = await identity();
    if (account.state === "local") return null;
    const origin = request.headers.get("origin");
    const extension = process.env.SIGNAL_EXTENSION_ID;
    const snapshot =
      feature === "screen" &&
      extension &&
      origin === "chrome-extension://" + extension;
    if (origin !== siteOrigin() && !snapshot)
      return { error: "Open Signal on its production site.", status: 403 };
    if (account.state === "guest")
      return { error: "Sign in to Signal and try again.", status: 401 };
    if (account.state === "waiting")
      return { error: "This account isn't on the beta list.", status: 403 };
    if ("invite" in account && account.invite) {
      return (await reserveAttempt(account.id, feature))
        ? null
        : {
            error:
              "Daily " +
              feature +
              " limit reached. Try again after midnight UTC.",
            status: 429,
          };
    }
    const database = createClient(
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
    const { data, error } = await database.rpc(
      "pro" in account && account.pro
        ? "consume_signal_pro_attempt"
        : "consume_signal_attempt",
      {
        account: account.id,
        kind: feature,
      },
    );
    if (error || typeof data !== "boolean") throw Error("Quota unavailable");
    if (!data)
      return {
        error:
          "Daily " + feature + " limit reached. Try again after midnight UTC.",
        status: 429,
      };
    return null;
  } catch {
    return {
      error: "Beta access is unavailable. Please try again later.",
      status: 503,
    };
  }
}
