import { readFile, mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join } from "node:path";
const plans = "https://signal-mock-interviewer.vercel.app/plans";
const folder = fileURLToPath(new URL(".", import.meta.url));
const id = /^\d{17,20}$/;
export async function run(
  args,
  {
    request = fetch,
    hook = process.env.SIGNAL_DISCORD_WEBHOOK,
    receipts = join(folder, ".receipts"),
    log = console.log,
  } = {},
) {
  const send = args.length === 2 && args[0] === "--send" && id.test(args[1]);
  if (args.length && !send)
    throw Error("Use node discord.mjs or node discord.mjs --send CHANNEL_ID.");
  const copy = await readFile(join(folder, "MESSAGES.md"), "utf8");
  const content = copy
    .match(
      /^## Discord · automated project announcement\r?\n([\s\S]*?)^## /m,
    )?.[1]
    ?.trim();
  if (!content || content.length > 2000 || !content.includes(plans + "#beta"))
    throw Error("Check the announcement in MESSAGES.md.");
  async function get(url, options = {}) {
    let response;
    try {
      response = await request(url, {
        ...options,
        redirect: "error",
        signal: AbortSignal.timeout(10000),
      });
    } catch {
      throw Error("Network error. Check delivery before retrying.");
    }
    if (!response.ok)
      throw Error(
        "Request failed with status " +
          response.status +
          ". Check the destination before retrying.",
      );
    return response;
  }
  const channel = args[1];
  let guild;
  if (send) {
    if (
      !/^https:\/\/discord\.com\/api\/webhooks\/\d{17,20}\/[a-zA-Z0-9_-]+$/.test(
        hook ?? "",
      )
    )
      throw Error(
        "Set a valid incoming Discord webhook using the hidden prompt.",
      );
    const meta = await (await get(hook)).json();
    if (
      meta.type !== 1 ||
      meta.channel_id !== channel ||
      !id.test(meta.guild_id)
    )
      throw Error("Webhook does not match the approved server channel.");
    guild = meta.guild_id;
  }
  const html =
    (await (await get(plans, { cache: "no-store" })).text())
      .replaceAll("<!-- -->", "")
      .split('<article id="beta"')[1]
      ?.split("</article>")[0] ?? "";
  const remaining = Number(html.match(/\b(\d+) of 25 spots left/)?.[1]);
  if (!(
    remaining > 0 &&
    remaining <= 25 &&
    html.includes("Sign in to join beta")
  ))
    throw Error("Stopped. Enrollment is full, paused or unverified.");
  log(new Date().toISOString() + " · " + remaining + " of 25 spots open");
  if (!send) {
    log("PREVIEW ONLY — nothing sent\n\n" + content);
    return;
  }
  await mkdir(receipts, { recursive: true, mode: 0o700 });
  const receipt = join(receipts, channel + ".json");
  const stamp = new Date().toISOString();
  try {
    await writeFile(receipt, JSON.stringify({ status: "pending", stamp }), {
      flag: "wx",
      mode: 0o600,
    });
  } catch {
    throw Error("Existing receipt or unavailable log. Stopped before posting.");
  }
  const result = await (
    await get(hook + "?wait=true", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content, allowed_mentions: { parse: [] } }),
    })
  ).json();
  if (result.channel_id !== channel || !id.test(result.id))
    throw Error("Unconfirmed delivery. Check the channel before any retry.");
  const link =
    "https://discord.com/channels/" + guild + "/" + channel + "/" + result.id;
  await writeFile(receipt, JSON.stringify({ status: "sent", stamp, link }));
  log("Published " + link);
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  run(process.argv.slice(2)).catch((error) => {
    console.error(
      error instanceof SyntaxError
        ? "Unrecognized response. Check the channel before retrying."
        : error.message,
    );
    process.exitCode = 1;
  });
}
