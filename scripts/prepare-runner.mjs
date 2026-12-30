import { build } from "esbuild";
import { Script } from "node:vm";
import { mkdir, writeFile } from "node:fs/promises";

// Keep QuickJS's embedded WASM out of the framework's chunk rewriter.
// A classic, self-contained worker needs no dynamic imports or chunk loader.
const {
  outputFiles: [file],
} = await build({
  entryPoints: ["lib/runner/runner.worker.ts"],
  bundle: true,
  format: "iife",
  platform: "browser",
  target: "es2022",
  charset: "ascii",
  minify: true,
  write: false,
});
new Script(file.text, { filename: "runner.js" });
await mkdir("public/_runner", { recursive: true });
await writeFile("public/_runner/runner.js", file.contents);

await build({
  entryPoints: ["lib/prep/sql.worker.ts"],
  alias: { "sql.js": "sql.js/dist/sql-wasm-inline.js" },
  platform: "browser",
  bundle: true,
  minify: true,
  format: "iife",
  external: ["node:*"],
  outfile: "public/_runner/sql.js",
});
