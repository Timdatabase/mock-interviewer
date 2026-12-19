import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { unzipSync } from "fflate";
import ts from "typescript";

async function load(path, replace = (code) => code) {
  const code = ts.transpileModule(await readFile(path, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  return import(
    "data:text/javascript;base64," +
      Buffer.from(replace(code)).toString("base64")
  );
}

test("only candidate speech supplies evidence and timestamps", async () => {
  const { recap } = await load("lib/interview/recap.ts");
  const fixture = [
    { role: "agent", text: "Explain time complexity", timestamp: 500 },
    { role: "user", text: "I test the empty input", timestamp: 4000 },
    {
      role: "user",
      text: "Because the set already contains it",
      timestamp: 8000,
    },
  ];
  assert.deepEqual(recap([], 0).moments, []);
  const report = recap(fixture, 1000);
  assert.deepEqual(
    report.moments.map((m) => [m.label, m.seconds]),
    [
      ["Testing", 3],
      ["Reasoning", 7],
    ],
  );
  assert.match(report.exercise, /runtime/);
  assert.equal(report.turns, 2);
});

test("archive uses one site for the bridge and host permission", async () => {
  const files = unzipSync(await readFile("public/signal-chrome.zip"));
  const manifest = JSON.parse(new TextDecoder().decode(files["manifest.json"]));
  const url = new URL(manifest.homepage_url);
  const match = url.protocol + "//" + url.hostname;
  assert.deepEqual(manifest.host_permissions, [match + "/*"]);
  assert.deepEqual(
    manifest.content_scripts.find((c) => c.js.includes("bridge.js")).matches,
    [match + "/companion*"],
  );
  for (const file of [
    "bridge.js",
    "panel.js",
    "screen.js",
    "service-worker.js",
    "widget.js",
  ]) {
    assert.deepEqual(
      Buffer.from(files[file]),
      await readFile("extension/" + file),
    );
  }
});

test("paid requests require a member, trusted origin and a successful quota check", async () => {
  const { checkAccess } = await load(
    "lib/account/access.ts",
    (code) =>
      code.replace(/^import .*;$/gm, "") +
      `
 function siteOrigin(){return "https://signal.example"}
 async function identity(){return {state:globalThis.member,id:'test'}}
 function createClient(){return {rpc:async()=>globalThis.result}}
 `,
  );
  const call = (origin = "https://signal.example") =>
    checkAccess(
      new Request("https://signal.example/api/voice/session", {
        headers: { origin },
      }),
      "voice",
    );
  globalThis.member = "guest";
  assert.equal((await call()).status, 401);
  globalThis.member = "waiting";
  assert.equal((await call()).status, 403);
  globalThis.member = "member";
  assert.equal((await call("https://other.example")).status, 403);
  globalThis.result = { error: true };
  assert.equal((await call()).status, 503);
  globalThis.result = { data: false };
  assert.equal((await call()).status, 429);
  globalThis.result = { data: true };
  assert.equal(await call(), null);
});

test("a daily invitation budget never grants the same slot twice", async () => {
  const { reserveAttempt } = await load(
    "lib/account/budget.ts",
    (code) =>
      code.replace(/^import .*;$/gm, "") +
      `
const used=new Map();
async function list({prefix}){return {blobs:[...used.values()].filter(b=>b.pathname.startsWith(prefix))}}
async function put(path,body,opts){
 if(opts.allowOverwrite!==false || opts.addRandomSuffix!==false || opts.access!=="private") throw Error("bad storage settings");
 if(used.has(path))throw Error("taken");
 used.set(path,{pathname:path});
}
`,
  );
  const attempts = await Promise.all(
    Array.from({ length: 10 }, () => reserveAttempt("beta-1", "voice")),
  );
  assert.equal(attempts.filter(Boolean).length, 3);
  assert.equal(await reserveAttempt("beta-2", "voice"), true);
  assert.equal(await reserveAttempt("beta-1", "assistant"), true);
});
