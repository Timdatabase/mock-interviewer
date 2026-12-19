import { readFile, writeFile } from "node:fs/promises";
import { zipSync } from "fflate";
import env from "@next/env";
env.loadEnvConfig(process.cwd());

const { SIGNAL_ORIGIN, VERCEL_PROJECT_PRODUCTION_URL, VERCEL } = process.env;
const hosted =
  VERCEL_PROJECT_PRODUCTION_URL && "https://" + VERCEL_PROJECT_PRODUCTION_URL;
const target = SIGNAL_ORIGIN || hosted || (!VERCEL && "http://localhost:3000");
if (!target) throw Error("Set SIGNAL_ORIGIN to your production HTTPS site.");
const site = new URL(target);
if (
  (site.protocol !== "https:" &&
    (VERCEL || site.origin !== "http://localhost:3000")) ||
  site.hostname.includes("*") ||
  site.href !== site.origin + "/" ||
  (VERCEL && ["localhost", "127.0.0.1"].includes(site.hostname))
)
  throw Error("Use a trusted HTTPS origin without a path.");

const files = {};
for (const name of [
  "manifest.json",
  "panel.html",
  "panel.css",
  "panel.js",
  "screen.js",
  "coaching.mjs",
  "service-worker.js",
  "widget.js",
  "bridge.js",
]) {
  files[name] = await readFile("extension/" + name);
}
if (
  site.protocol === "https:" &&
  (!process.env.SIGNAL_EXTENSION_ID || !process.env.OPENAI_API_KEY)
) {
  files["panel.html"] = Buffer.from(
    files["panel.html"]
      .toString()
      .replace(
        '<button id="share">',
        '<button id="share" hidden style="display:none">',
      ),
  );
}
const manifest = JSON.parse(files["manifest.json"].toString());
manifest.homepage_url = site.origin + "/";
const match = site.protocol + "//" + site.hostname;
manifest.content_scripts.find((s) => s.js.includes("bridge.js")).matches = [
  match + "/companion*",
];
manifest.host_permissions = [match + "/*"];
files["manifest.json"] = Buffer.from(JSON.stringify(manifest, null, 2));
const archive = zipSync(files, { mtime: new Date(2020, 0, 1) });
await writeFile("public/signal-chrome.zip", archive);
console.log("Packaged Signal", manifest.version, "for", site.origin);
