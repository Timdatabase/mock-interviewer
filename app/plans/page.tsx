import Link from "next/link";
import { Check, ArrowRight } from "lucide-react";
import { Account } from "@/components/Account";
import { BetaAccess } from "@/components/BetaAccess";
import SignalLogo from "@/components/SignalLogo";
import { billingEnabled } from "@/lib/account/billing";
import { codesEnabled } from "@/lib/account/invites";
import { betaAvailability } from "@/lib/account/membership";
import { identity } from "@/lib/account/server";
import { demoEnabled } from "@/lib/voice/demo";
import s from "./plans.module.css";

export const metadata = { title: "Plans | Signal" };
function Features({ items }: { items: string[] }) {
  return (
    <ul>
      {items.map((item) => (
        <li key={item}>
          <Check size={17} />
          {item}
        </li>
      ))}
    </ul>
  );
}
export default async function Plans({ searchParams }: PageProps<"/plans">) {
  const params = await searchParams;
  const [user, availability] = await Promise.all([
    identity().catch(() => ({ state: "unavailable" as const })),
    betaAvailability(),
  ]);
  const verified = "customer" in user;
  const member = user.state === "member";
  const pro = verified && user.pro;
  const beta = verified && user.beta;
  const signup = availability.state === "open";
  const checkout = billingEnabled() && !!process.env.SUPABASE_URL;
  const demo = demoEnabled();
  const login = "/auth/start?next=%2Fplans";
  const message =
    user.state === "unavailable"
      ? "Account access is temporarily unavailable. Written practice is still open."
      : params.beta === "full"
        ? "This beta group is full. You can still use written practice."
        : params.beta === "error"
          ? "Couldn’t reserve a spot. Please retry."
          : params.beta === "joined" && beta
            ? "You’re in the beta. Open an interview and choose Start voice to hear Sam or Sam chat to type."
            : params.billing === "error"
              ? "Stripe couldn’t open. Please try again."
              : params.billing === "existing"
                ? "You already have a subscription. Use Manage billing to review it."
                : params.billing === "cancel"
                  ? "Checkout canceled. Your plan hasn’t changed."
                  : params.billing === "return"
                    ? pro
                      ? "Test subscription verified. Pro is active."
                      : "Checking your subscription. Refresh in a moment to see the latest status."
                    : "";
  return (
    <main className={s.plans}>
      <header>
        <Link href="/">
          <SignalLogo />
        </Link>
        <Account />
      </header>
      <section>
        <Link href="/">← Interview setup</Link>
        <h1>
          Practice at your pace<span>.</span>
        </h1>
        <p>
          Start with written practice. Add voice when you’re ready to talk
          through your answers.
        </p>
        {message && <p role="status">{message}</p>}
        {checkout && (
          <p role="note">
            Stripe test mode · Use test cards only. No real payments.
          </p>
        )}
        <div className={s.cards}>
          <article>
            <h2>Free</h2>
            <strong>
              $0 <small>no card needed</small>
            </strong>
            <Features
              items={[
                "Coding, debugging, behavioral, system design, Resume Grill and product sense practice",
                "Study plans from PDFs and notes",
                "Code editor, tests and timer",
                "System design whiteboard",
                ...(demo
                  ? ["One 5-minute voice demo per network, while available"]
                  : []),
              ]}
            />
            <Link href="/#prep">
              Build a prep plan <ArrowRight size={16} />
            </Link>
          </article>
          <article id="beta" className={s.beta}>
            <h2>Beta</h2>
            <strong>
              $0 <small>during beta</small>
            </strong>
            <Features
              items={[
                "Everything in Free",
                "One voice start and two text chats per day",
                "Up to 10 minutes per session",
                "Interview transcript and review",
              ]}
            />
            {!member && availability.state === "open" && (
              <small>
                {availability.remaining} of {availability.capacity} spots left ·
                No card needed
              </small>
            )}
            {member ? (
              <Link href="/">
                Start practicing <ArrowRight size={16} />
              </Link>
            ) : signup && verified ? (
              <form action="/auth/join" method="post">
                <button>Join the free beta</button>
              </form>
            ) : signup && user.state === "guest" ? (
              <a href={login}>Sign in to join beta</a>
            ) : availability.state === "full" ? (
              <small>
                All {availability.capacity} spots are taken. Enrollment is
                paused. Written practice is still free.
              </small>
            ) : availability.state === "unavailable" ||
              user.state === "unavailable" ? (
              <small>Can’t check availability right now. Please refresh.</small>
            ) : !codesEnabled() ? (
              <small>Enrollment is paused</small>
            ) : null}
            {codesEnabled() && !member && <BetaAccess />}
          </article>
          {checkout && (
            <article>
              <h2>Pro</h2>
              <strong>
                $9 <small>USD / month</small>
              </strong>
              <Features
                items={[
                  "Everything in Beta",
                  "Two voice starts and three text chats per day",
                  "Monthly subscription",
                  "Manage or cancel through Stripe",
                ]}
              />
              {verified ? (
                <>
                  {!pro && (
                    <form action="/api/billing/checkout" method="post">
                      <button>Test $9 monthly checkout</button>
                    </form>
                  )}
                  {user.customer && (
                    <form action="/api/billing/portal" method="post">
                      <button>Manage billing</button>
                    </form>
                  )}
                </>
              ) : user.state === "guest" ? (
                <a href={login}>Sign in for test checkout</a>
              ) : (
                <small>Coming soon · No charges</small>
              )}
            </article>
          )}
        </div>
        <footer>
          Sam’s voice and chat limits reset at midnight UTC. Each connection
          attempt counts, including retries. Sessions depend on the shared
          monthly allowance. Gemini chats allow up to 10 replies.{" "}
          {codesEnabled() && "A shared code shares one allowance."}
        </footer>
      </section>
    </main>
  );
}
