import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { GoogleGenAI, Modality } from "@google/genai";
const { outputFiles } = await build({
  stdin: {
    contents:
      'export * from "./lib/voice/ledger";export * from "./lib/voice/google";export * from "./app/api/voice/session/route";export {update} from "./lib/voice/store"',
    resolveDir: process.cwd(),
  },
  platform: "node",
  format: "esm",
  bundle: true,
  write: false,
  plugins: [
    {
      name: "test",
      setup(b) {
        b.onResolve(
          {
            filter:
              /^(@vercel\/blob|@google\/genai|@\/lib\/(account\/server|voice\/(authorize|demo)))$/,
          },
          (args) => ({ path: args.path, namespace: "mock" }),
        );
        b.onLoad({ filter: /.*/, namespace: "mock" }, () => ({
          contents:
            "export const {get,put,identity,siteOrigin,GoogleGenAI,Modality,demo,authorizeVoice}=globalThis.samMock",
        }));
      },
    },
  ],
});
const store = new Map();
let calls = 0,
  state = "member",
  rejectPrimary = false;
globalThis.samMock = {
  GoogleGenAI,
  Modality,
  siteOrigin: () => "https://app.example",
  identity: () => ({ state, id: "test" }),
  authorizeVoice: () => {
    calls++;
    return rejectPrimary
      ? new Response(null, { status: 429 })
      : Response.json({ signedUrl: "wss://primary.example" });
  },
  async get(path) {
    const item = store.get(path);
    if (!item) return null;
    return {
      statusCode: 200,
      blob: { etag: item.etag },
      stream: new Response(item.body).body,
    };
  },
  async put(path, body, opts) {
    const old = store.get(path);
    if (old && (!opts.allowOverwrite || opts.ifMatch !== old.etag))
      throw Error("Conflict");
    store.set(path, { body, etag: crypto.randomUUID() });
  },
};
const { reserve, empty, spendTurn, lowBalance, update, POST } = await import(
  "data:text/javascript;base64," +
    Buffer.from(outputFiles[0].contents).toString("base64")
);
const start = {
  now: Date.now(),
  user: "alice",
  text: false,
  pro: false,
  google: true,
  low: false,
  ticket: "t",
};
test("one voice, two text starts, ten turns per ticket, daily UTC reset", () => {
  const l = empty("");
  assert.equal(reserve(l, start), "eleven");
  assert.equal(reserve(l, start), "daily");
  for (const ticket of ["a", "b"])
    assert.equal(reserve(l, { ...start, ticket, text: true }), "chat");
  assert.equal(reserve(l, { ...start, text: true }), "daily");
  assert(!spendTurn(l, "bob", "a", start.now));
  for (let i = 0; i < 10; i++) assert(spendTurn(l, "alice", "a", start.now));
  assert(!spendTurn(l, "alice", "a", start.now));
  assert(!spendTurn(l, "alice", "b", start.now + 600001));
  assert.equal(reserve(l, { ...start, now: start.now + 86400000 }), "eleven");
  assert.equal(l.spent, 240);
});
test("switch at 80%, honor consent and stop at the budget", () => {
  const l = empty("");
  l.spent = 2000;
  assert.equal(reserve(l, start), "gemini");
  assert.equal(reserve(l, { ...start, user: "bob", google: false }), "eleven");
  assert.equal(reserve(empty(""), { ...start, low: true }), "gemini");
  l.spent = 2499;
  assert.equal(reserve(l, { ...start, user: "c" }), "budget");
  assert.equal(l.spent, 2499);
});
test("racing writes cannot issue more sessions than reserved", async () => {
  store.clear();
  const results = await Promise.all(
    Array.from({ length: 3 }, () =>
      update(start.now, (l) => reserve(l, start)),
    ),
  );
  assert.equal(results.filter((v) => v === "eleven").length, 1);
});
test("backup attempts expire and cannot be replayed or used by other accounts", () => {
  const l = empty("");
  reserve(l, start);
  const r = { ...start, backup: "t" };
  assert.equal(reserve(l, { ...r, user: "bob" }), "expired");
  assert.equal(reserve(l, r), "gemini");
  assert.equal(reserve(l, r), "expired");
  assert.equal(l.users.alice.voice, 1);
  const old = empty("");
  reserve(old, start);
  assert.equal(reserve(old, { ...r, now: start.now + 60001 }), "expired");
});
test("provider consent, origin and beta checks precede credentials; Google issues a scoped one-use token after ElevenLabs failure", async () => {
  store.clear();
  const old = globalThis.fetch;
  process.env.GEMINI_API_KEY = "unit-test-key";
  process.env.SIGNAL_GEMINI_ENABLED = "1";
  process.env.ELEVENLABS_API_KEY = "test-eleven";
  let setup;
  globalThis.fetch = async (url, opts) => {
    if (String(url).includes("subscription"))
      return new Response(null, { status: 401 });
    assert.match(String(url), /v1beta\/auth_tokens/);
    setup = JSON.parse(opts.body);
    return Response.json({ name: "auth_tokens/test" });
  };
  const call = (origin = "https://app.example", headers = {}) =>
    POST(
      new Request("https://app.example/api/voice/session", {
        method: "POST",
        headers: { origin, ...headers },
      }),
    );
  try {
    assert.equal((await call("https://wrong.example")).status, 403);
    state = "waiting";
    assert.equal((await call()).status, 403);
    state = "member";
    assert.equal((await call()).status, 428);
    assert.equal(calls, 0);
    rejectPrimary = true;
    const response = await call(undefined, { "x-signal-google": "allowed" });
    assert.equal(response.status, 200);
    assert.equal(calls, 1);
    assert.deepEqual(await response.json(), {
      provider: "gemini",
      model: "gemini-live-1",
      token: "auth_tokens/test",
    });
    assert.equal(setup.uses, 1);
    assert.equal(setup.bidiGenerateContentSetup.model, "models/gemini-live-1");
    assert(Date.parse(setup.expireTime) <= Date.now() + 600000);
    assert.equal(
      (await call(undefined, { "x-signal-google": "allowed" })).status,
      429,
    );
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = old;
  }
});
test("readable ElevenLabs balance and missing permission are distinct", async () => {
  const old = globalThis.fetch;
  try {
    process.env.ELEVENLABS_API_KEY = "dummy";
    globalThis.fetch = async () =>
      Response.json({ character_count: 79, character_limit: 100 });
    assert.equal(await lowBalance(), false);
    globalThis.fetch = async () =>
      Response.json({ character_count: 80, character_limit: 100 });
    assert.equal(await lowBalance(), true);
    globalThis.fetch = async () => new Response(null, { status: 401 });
    assert.equal(await lowBalance(), null);
  } finally {
    globalThis.fetch = old;
  }
});
test("Google disabled retains ElevenLabs, with separate chat and voice admissions", async () => {
  process.env.SIGNAL_GEMINI_ENABLED = "0";
  state = "member";
  rejectPrimary = false;
  store.clear();
  const request = async (suffix) =>
    POST(
      new Request("https://app.example/api/voice/session" + suffix, {
        method: "POST",
        headers: {
          origin: "https://app.example",
          "x-signal-google": "allowed",
        },
      }),
    );
  assert.deepEqual(await (await request("")).json(), {
    signedUrl: "wss://primary.example",
  });
  assert.equal((await request("")).status, 429);
  assert.equal((await request("?mode=chat")).status, 200);
  assert.equal((await request("?mode=chat")).status, 200);
  assert.equal((await request("?mode=chat")).status, 429);
});
