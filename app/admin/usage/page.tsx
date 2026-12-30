import { notFound } from "next/navigation";
import Link from "next/link";
import { identity } from "@/lib/account/server";
import { read } from "@/lib/voice/store";
import { budget } from "@/lib/voice/ledger";
import { lowBalance } from "@/lib/voice/google";
import css from "../../plans/plans.module.css";
export const dynamic = "force-dynamic";
const dollars = (n: number) => "$" + (n / 100).toFixed(2);
export default async function Usage() {
  const id = process.env.SIGNAL_USAGE_ADMIN_ID;
  if (!id) notFound();
  const account = await identity();
  if (
    account.state !== "member" ||
    account.id !== id ||
    ("invite" in account && account.invite)
  )
    notFound();
  const now = new Date().getTime();
  const [{ ledger }, low] = await Promise.all([read(now), lowBalance()]);
  const google =
    process.env.SIGNAL_GEMINI_ENABLED === "1" && !!process.env.GEMINI_API_KEY;
  const limit = budget();
  return (
    <main className={css.plans}>
      <header>
        Signal · Owner view<Link href="/">Interview setup</Link>
      </header>
      <section>
        <h1>Sam usage</h1>
        <p>
          {new Date(now).toISOString().slice(0, 7)} UTC · Estimated reservations
          since tracking began. Includes failed starts. Check provider invoices
          for actual spend.
        </p>
        <div className={css.cards}>
          <article className={css.beta}>
            <h2>Remaining estimate</h2>
            <strong>{dollars(Math.max(0, limit - ledger.spent))}</strong>
            <progress
              value={ledger.spent}
              max={Math.max(1, limit)}
              aria-label="Reserved budget"
            />
            <small>
              {dollars(ledger.spent)} reserved of {dollars(limit)}
            </small>
          </article>
          <article>
            <h2>ElevenLabs</h2>
            <strong>
              {ledger.counts.eleven} <small>voice starts</small>
            </strong>
            <span>{ledger.counts.elevenChat} text starts</span>
            <small>
              {low === null
                ? "Subscription usage unavailable"
                : low
                  ? "At least 80% used or key missing"
                  : "Below 80% of subscription credits"}
            </small>
          </article>
          <article>
            <h2>Gemini</h2>
            <strong>
              {ledger.counts.gemini} <small>voice starts</small>
            </strong>
            <span>{ledger.counts.chat} text starts</span>
            <small>
              {google ? "Enabled with participant consent" : "Routing off"}
            </small>
          </article>
        </div>
        <p>
          New voice starts can switch at {dollars(Math.floor(limit * 0.8))}{" "}
          reserved or 80% of ElevenLabs credits, when available. A fallback can
          reserve both providers for one voice start.
        </p>
      </section>
    </main>
  );
}
