import env from "@next/env";
import Stripe from "stripe";
env.loadEnvConfig(process.cwd(), true);
const key = process.env.STRIPE_SECRET_KEY;
if (!key?.startsWith("sk_test_")) {
  console.error(
    "Set STRIPE_SECRET_KEY in .env.local to a Stripe sandbox secret. Live keys are refused.",
  );
  process.exitCode = 1;
} else {
  const stripe = new Stripe(key);
  const lookup = "signal_pro_usd_10_monthly_v1";
  try {
    let [price] = (
      await stripe.prices.list({ lookup_keys: [lookup], limit: 1 })
    ).data;
    if (!price) {
      const product = await stripe.products.create(
        { name: "Signal Pro", metadata: { app: "signal" } },
        { idempotencyKey: lookup + "_product" },
      );
      price = await stripe.prices.create(
        {
          currency: "usd",
          unit_amount: 1000,
          recurring: { interval: "month" },
          product: product.id,
          lookup_key: lookup,
        },
        { idempotencyKey: lookup + "_price" },
      );
    }
    if (
      price.livemode ||
      !price.active ||
      price.currency !== "usd" ||
      price.unit_amount !== 1000 ||
      price.recurring?.interval !== "month" ||
      price.recurring.interval_count !== 1 ||
      price.recurring.usage_type !== "licensed" ||
      price.billing_scheme !== "per_unit" ||
      price.transform_quantity
    )
      throw Error("Unexpected price");
    console.log(
      "Signal Pro sandbox price verified. Set this in .env.local and restart Signal.",
    );
    console.log("STRIPE_PRO_PRICE_ID=" + price.id);
  } catch (e) {
    console.error(
      "Stripe setup failed. Check the sandbox key, product permissions and the existing price in Stripe.",
      e.requestId ?? "",
    );
    process.exitCode = 1;
  }
}
