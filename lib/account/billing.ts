import Stripe from "stripe";
import { admin, membership } from "./membership";

export function billingEnabled() {
  return (
    process.env.VERCEL_ENV !== "production" &&
    process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_") === true &&
    /^price_[A-Za-z0-9]+$/.test(process.env.STRIPE_PRO_PRICE_ID ?? "")
  );
}
function stripe() {
  if (!billingEnabled()) throw Error("Test billing is disabled");
  return new Stripe(process.env.STRIPE_SECRET_KEY!, {
    timeout: 8000,
    maxNetworkRetries: 1,
  });
}
export function validPrice(p: Stripe.Price) {
  return (
    !p.livemode &&
    p.active &&
    p.currency === "usd" &&
    p.unit_amount === 1000 &&
    p.recurring?.interval === "month" &&
    p.recurring.interval_count === 1 &&
    p.recurring.usage_type === "licensed" &&
    p.billing_scheme === "per_unit" &&
    !p.transform_quantity
  );
}
export async function hasPro(customer: string) {
  const result = await stripe().subscriptions.list({
    customer,
    status: "active",
    price: process.env.STRIPE_PRO_PRICE_ID!,
    limit: 1,
  });
  return result.data.some(
    (s) =>
      !s.livemode &&
      s.customer === customer &&
      s.status === "active" &&
      s.items.data.some(
        (item) =>
          item.price.id === process.env.STRIPE_PRO_PRICE_ID &&
          validPrice(item.price) &&
          item.current_period_end > Date.now() / 1000,
      ),
  );
}

export async function billingUrl(
  id: string,
  action: "checkout" | "portal",
  origin: string,
) {
  const client = stripe();
  let { customer } = await membership(id);
  const home = origin + "/plans";
  if (action === "portal") {
    if (!customer) throw Error("No customer");
    return (
      await client.billingPortal.sessions.create({ customer, return_url: home })
    ).url;
  }
  const price = await client.prices.retrieve(process.env.STRIPE_PRO_PRICE_ID!);
  if (!validPrice(price)) throw Error("Wrong price");
  if (!customer) {
    const created = await client.customers.create(
      { metadata: { signal_id: id } },
      { idempotencyKey: "signal-customer-" + id },
    );
    const { error } = await admin()
      .from("signal_accounts")
      .upsert(
        { account_id: id, stripe_test_customer: created.id },
        { onConflict: "account_id", defaultToNull: false },
      );
    if (error) throw Error("Failed to save customer");
    customer = created.id;
  }
  const existing = await client.subscriptions.list({
    customer,
    status: "all",
    limit: 100,
  });
  if (
    existing.has_more ||
    existing.data.some(
      (s) => !["canceled", "incomplete_expired"].includes(s.status),
    )
  )
    return home + "?billing=existing";
  const open = await client.checkout.sessions.list({
    customer,
    status: "open",
    limit: 10,
  });
  const pending = open.data.find(
    (s) =>
      s.mode === "subscription" &&
      s.metadata?.price === price.id &&
      s.client_reference_id === id,
  );
  if (pending?.url) return pending.url;
  if (open.data.some((s) => s.mode === "subscription"))
    throw Error("Another checkout is open");
  const session = await client.checkout.sessions.create(
    {
      mode: "subscription",
      customer,
      client_reference_id: id,
      metadata: { price: price.id },
      subscription_data: { metadata: { signal_id: id } },
      line_items: [{ price: price.id, quantity: 1 }],
      success_url: home + "?billing=return",
      cancel_url: home + "?billing=cancel",
    },
    {
      idempotencyKey:
        "signal-checkout-" +
        id +
        "-" +
        price.id +
        "-" +
        Math.floor(Date.now() / 60000),
    },
  );
  if (!session.url) throw Error("Checkout unavailable");
  return session.url;
}
