import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { run } from "./discord.mjs";
const channel = "123456789012345678";
const args = ["--send", channel];
async function fixture() {
  const receipts = await mkdtemp(join(tmpdir(), "signal-outreach-"));
  const x = {
    seats: 3,
    posts: 0,
    receipts,
    log: () => {},
    hook: "https://discord.com/api/webhooks/" + channel + "/fake",
    request: async (url, init) => {
      if (url.includes("vercel.app"))
        return new Response(
          '<article id="beta">' +
            x.seats +
            " of 25 spots left Sign in to join beta</article>",
        );
      if (init.method === "POST") {
        x.posts++;
        assert.deepEqual(JSON.parse(init.body).allowed_mentions, { parse: [] });
        if (x.fail) throw Error("timeout");
      }
      return Response.json({
        channel_id: channel,
        type: 1,
        guild_id: channel,
        id: channel,
      });
    },
  };
  return x;
}
test("preview only, closed campaign, unreadable page and wrong channel never post", async () => {
  const x = await fixture();
  await run([], x);
  await assert.rejects(run(["--send", "223456789012345678"], x), /approved/);
  for (const n of [0, 26, "unknown"]) {
    x.seats = n;
    await assert.rejects(run(args, x), /Stopped/);
  }
  assert.equal(x.posts, 0);
});
test("concurrent calls to the same channel post once", async () => {
  const x = await fixture();
  const results = await Promise.allSettled([run(args, x), run(args, x)]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(x.posts, 1);
});
test("ambiguous delivery prevents another attempt", async () => {
  const x = await fixture();
  x.fail = true;
  await assert.rejects(run(args, x), /Network/);
  await assert.rejects(run(args, x), /receipt/);
  assert.equal(x.posts, 1);
});
