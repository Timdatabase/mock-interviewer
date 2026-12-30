import { build } from "esbuild";
import assert from "node:assert/strict";
import { test } from "node:test";
import { z } from "zod";
const db = new Map();
globalThis.testDb = db;
globalThis.testZod = z;
const { outputFiles } = await build({
  stdin: {
    contents:
      'export * from "./lib/browser/progress";export {POST} from "./app/api/evaluation/route"',
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: "node",
  format: "esm",
  write: false,
  plugins: [
    {
      name: "fixture",
      setup(b) {
        b.onResolve(
          { filter: /^(idb-keyval|zod|@\/lib\/account\/access)$/ },
          (a) => ({ path: a.path, namespace: "mock" }),
        );
        b.onLoad({ filter: /.*/, namespace: "mock" }, () => ({
          contents: `
 export const z=globalThis.testZod;
 export const checkAccess=async()=>globalThis.denied;
 export const createStore=name=>{if(!globalThis.testDb.has(name))globalThis.testDb.set(name,new Map());return globalThis.testDb.get(name)};
 export const set=(k,v,s)=>s.set(k,v),del=(k,s)=>s.delete(k),values=async s=>[...s.values()];`,
        }));
      },
    },
  ],
});
const { progressStore, POST } = await import(
  "data:text/javascript;base64," +
    Buffer.from(outputFiles[0].contents).toString("base64")
);
test("older account sessions move explicitly and guests stay local", async () => {
  let account = { state: "guest" };
  const rows = new Map();
  globalThis.fetch = async (path, opts) => {
    if (path === "/auth/status") return Response.json(account);
    assert.equal(opts.headers["x-signal-owner"], "first");
    if (opts.method === "PUT") {
      const r = JSON.parse(opts.body);
      rows.set(r.id, r);
      return Response.json(true);
    }
    if (opts.method === "DELETE") {
      rows.delete(path.split("=")[1]);
      return Response.json(true);
    }
    return Response.json({ rows: [...rows.values()], next: null });
  };
  const guest = await progressStore();
  await guest.save({ id: "guest" });
  account = { id: "first", state: "member", sync: false };
  const old = await progressStore();
  await old.save({ id: "old" });
  account.sync = true;
  const store = await progressStore();
  assert.deepEqual(await store.list(), [{ id: "old" }]);
  assert.equal(rows.size, 0);
  await store.upload({ id: "old" });
  assert.deepEqual(await old.list(), []);
  await store.save({ id: "new" });
  assert.equal(rows.size, 2);
  await store.remove("old");
  assert.deepEqual(await store.list(), [{ id: "new" }]);
  assert.deepEqual(await guest.list(), [{ id: "guest" }]);
});
test("AI feedback requires allowance, validates output and requests no storage", async () => {
  process.env.OPENAI_API_KEY = "test";
  const request = () =>
    new Request("https://example.com/api/evaluation", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ evidence: "A practice interview answer." }),
    });
  globalThis.denied = { status: 429, error: "limit" };
  let calls = 0;
  const feedback = { strength: "A", gap: "B", nextStep: "C" };
  globalThis.fetch = async (_, options) => {
    calls++;
    assert.equal(JSON.parse(options.body).store, false);
    return Response.json({
      output: [
        {
          type: "message",
          content: [
            {
              type: "output_text",
              text: JSON.stringify(calls === 1 ? feedback : {}),
            },
          ],
        },
      ],
    });
  };
  assert.equal((await POST(request())).status, 429);
  assert.equal(calls, 0);
  globalThis.denied = null;
  assert.deepEqual(await (await POST(request())).json(), feedback);
  assert.equal((await POST(request())).status, 502);
});
