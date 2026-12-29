import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import ts from "typescript";
async function load(path, mocks) {
  const { outputText } = ts.transpileModule(await readFile(path, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });
  const exports = {};
  Function(
    "exports",
    "require",
    "process",
    "fetch",
    outputText,
  )(exports, (key) => mocks[key], { env: mocks.env }, mocks.fetch);
  return exports;
}
const price = {
  id: "price_Test",
  active: true,
  livemode: false,
  currency: "usd",
  unit_amount: 900,
  billing_scheme: "per_unit",
  recurring: { interval: "month", interval_count: 1, usage_type: "licensed" },
};
const origin = "https://example.org";
async function billing() {
  const env = {
    STRIPE_PRO_PRICE_ID: price.id,
    STRIPE_SECRET_KEY: "sk_test_fixture",
  };
  const state = { subs: [], pending: [], calls: [], customer: "cus_test" };
  const client = {
    prices: { retrieve: async () => price },
    subscriptions: { list: async () => ({ data: state.subs }) },
    checkout: {
      sessions: {
        list: async () => ({ data: state.pending }),
        create: async (data) => {
          state.calls.push(data);
          return { url: "checkout" };
        },
      },
    },
    billingPortal: {
      sessions: {
        create: async (data) => ({ url: "portal/" + data.customer }),
      },
    },
  };
  const lib = await load("lib/account/billing.ts", {
    env,
    stripe: class {
      constructor() {
        Object.assign(this, client);
      }
    },
    "./membership": { membership: async () => state },
  });
  return { lib, state, env };
}
test("only a monthly $9 USD sandbox price can be sold", async () => {
  const { lib, env } = await billing();
  assert.equal(lib.billingEnabled(), true);
  assert.equal(lib.validPrice(price), true);
  for (const change of [
    { livemode: true },
    { unit_amount: 1000 },
    { currency: "eur" },
    { recurring: { ...price.recurring, interval_count: 2 } },
    { active: false },
  ])
    assert.equal(lib.validPrice({ ...price, ...change }), false);
  env.VERCEL_ENV = "production";
  assert.equal(lib.billingEnabled(), false);
  env.VERCEL_ENV = "preview";
  env.STRIPE_SECRET_KEY = "sk_live_fixture";
  assert.equal(lib.billingEnabled(), false);
});
test("checkout is tied to the stored customer and reuses open sessions", async () => {
  const { lib, state } = await billing();
  const go = () => lib.billingUrl("user", "checkout", origin);
  assert.equal(await go(), "checkout");
  assert.deepEqual(state.calls[0].line_items, [
    { price: price.id, quantity: 1 },
  ]);
  assert.equal(state.calls[0].customer, state.customer);
  assert.equal(
    await lib.billingUrl("user", "portal", origin),
    "portal/cus_test",
  );
  state.pending = [{ ...state.calls[0], url: "resume" }];
  assert.equal(await go(), "resume");
  state.subs = [{ status: "past_due" }];
  assert.equal(await go(), origin + "/plans?billing=existing");
  assert.equal(state.calls.length, 1);
});
test("only an unexpired active subscription for the correct customer grants Pro", async () => {
  const { lib, state } = await billing();
  const sub = {
    customer: "cus_test",
    status: "active",
    livemode: false,
    items: { data: [{ price, current_period_end: Date.now() / 1000 + 500 }] },
  };
  state.subs = [sub];
  assert.ok(await lib.hasPro("cus_test"));
  assert.equal(await lib.hasPro("other"), false);
  sub.status = "canceled";
  assert.equal(await lib.hasPro("cus_test"), false);
  sub.status = "active";
  sub.items.data[0].current_period_end = 1;
  assert.equal(await lib.hasPro("cus_test"), false);
});
test("guest demos reject unsafe agents, repeats and concurrent requests over budget", async () => {
  const paths = new Set();
  const config = {
    conversation_config: { conversation: { max_duration_seconds: 600 } },
    platform_settings: {
      auth: { enable_auth: true },
      call_limits: { daily_limit: 2 },
    },
  };
  const { demo } = await load("lib/voice/demo.ts", {
    env: {
      VERCEL: "1",
      SIGNAL_DEMO_SALT: "x".repeat(32),
      SIGNAL_DEMO_STARTS: "2",
      SIGNAL_DEMO_AGENT_ID: "demo",
      ELEVENLABS_API_KEY: "test",
      BLOB_READ_WRITE_TOKEN: "test",
    },
    "node:crypto": await import("node:crypto"),
    "node:net": await import("node:net"),
    "next/headers": { cookies: async () => new Map() },
    "@/lib/account/server": { siteOrigin: () => origin },
    "@vercel/blob": {
      list: async ({ prefix }) => ({
        blobs: [...paths]
          .filter((path) => path.startsWith(prefix))
          .map((pathname) => ({ pathname })),
      }),
      put: async (path, _, opts) => {
        assert.equal(opts.allowOverwrite, false);
        if (paths.has(path)) throw Error("taken");
        paths.add(path);
      },
    },
    "./authorize": {
      authorizeVoice: async (id) => {
        assert.equal(id, "demo");
        return Response.json({});
      },
    },
    fetch: async () => Response.json(config),
  });
  const run = async (n, site = origin) =>
    (
      await demo(
        new Request(origin, {
          headers: { origin: site, "x-vercel-forwarded-for": "192.0.2." + n },
        }),
      )
    ).status;
  assert.equal(await run(1, "https://bad.example"), 403);
  assert.equal(await run(1), 503);
  config.conversation_config.conversation.max_duration_seconds = 300;
  assert.equal(await run(1), 200);
  assert.equal(await run(1), 429);
  const attempts = await Promise.all([2, 3, 4, 5].map((n) => run(n)));
  assert.equal(attempts.filter((s) => s === 200).length, 1);
  assert.ok([...paths].every((path) => !path.includes("192.0.2")));
});

test("beta seat display counts only enrolled members and fails closed", async () => {
  const env = {
    SUPABASE_URL: "https://example.org",
    SIGNAL_BETA_CAPACITY: "25",
  };
  let result = { count: 24, error: null };
  const query = {
    from(name) {
      assert.equal(name, "signal_accounts");
      return query;
    },
    select(field, options) {
      assert.equal(field, "account_id");
      assert.deepEqual(options, { head: true, count: "exact" });
      return query;
    },
    not(column, operator, value) {
      assert.deepEqual([column, operator, value], ["beta_since", "is", null]);
      return result;
    },
  };
  const { betaAvailability } = await load("lib/account/membership.ts", {
    env,
    "@supabase/supabase-js": { createClient: () => query },
  });
  assert.deepEqual(await betaAvailability(), {
    state: "open",
    capacity: 25,
    remaining: 1,
  });
  result.count = 25;
  assert.equal((await betaAvailability()).state, "full");
  result.count = 26;
  assert.equal((await betaAvailability()).state, "full");
  result = { count: null, error: true };
  assert.equal((await betaAvailability()).state, "unavailable");
  env.SIGNAL_BETA_CAPACITY = "0";
  assert.equal((await betaAvailability()).state, "paused");
});

test("a strict account cap blocks both existing code cookies and new codes", async () => {
  const crypto = await import("node:crypto");
  const code = "a".repeat(32);
  const env = {
    SIGNAL_INVITE_HASHES: crypto
      .createHash("sha256")
      .update(code)
      .digest("hex"),
  };
  const { codesEnabled, invitation } = await load("lib/account/invites.ts", {
    env,
    "node:crypto": crypto,
  });
  assert.ok(invitation(code));
  env.SIGNAL_BETA_ACCOUNTS_ONLY = "1";
  assert.equal(codesEnabled(), false);
  assert.equal(invitation(code), null);
});
