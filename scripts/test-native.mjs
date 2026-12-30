// Only compile repository-owned starters and fixed fixtures here. Candidate code
// runs exclusively in a fresh remote sandbox.
import { build } from "esbuild";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
const dir = await mkdtemp(join(tmpdir(), "signal-native-"));
try {
  const outfile = join(dir, "test.mjs");
  await build({
    stdin: {
      contents:
        'export * from "./lib/runner/native";export * from "./lib/runner/languages"',
      resolveDir: process.cwd(),
    },
    platform: "node",
    format: "esm",
    bundle: true,
    outfile,
  });
  const { program, readOutput, starterFor, signatures } = await import(
    pathToFileURL(outfile)
  );
  const questions = JSON.parse(await readFile("data/questions.json", "utf8"));
  for (const lang of ["go", "java", "cpp"]) {
    for (const id of Object.keys(signatures)) {
      const { testCases } = questions.find((q) => q.id === id);
      let code = starterFor(lang, { id, starterCode: "" });
      if (id === "step-count")
        code = code.replace(
          /return [^\n]+/,
          lang === "go"
            ? "a,b:=1,1; for i:=0;i<n;i++ {a,b=b,a+b}; return a"
            : "int a=1,b=1;while(n-->0){int c=a+b;a=b;b=c;}return a;",
        );
      const { files, build, run } = program(lang, id, code, testCases);
      for (const file of files)
        await writeFile(join(dir, file.path), file.content);
      const exec = (command) => {
        const [cmd, ...args] = command.replace("GOPROXY=off ", "").split(" ");
        return execFileSync(cmd, args, {
          cwd: dir,
          encoding: "utf8",
          timeout: 60000,
          env: { ...process.env, GOPROXY: "off" },
        });
      };
      exec(build);
      const result = readOutput(id, testCases, exec(run), 0);
      assert.equal(result.cases.length, testCases.length);
      if (id === "step-count") assert(result.cases.every((t) => t.passed));
      console.log(lang, id, "ok");
    }
  }
} finally {
  await rm(dir, { recursive: true, force: true });
}
