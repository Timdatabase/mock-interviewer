import { Sandbox } from "@vercel/sandbox";
import { identity, siteOrigin } from "@/lib/account/server";
import { reserveAttempt } from "@/lib/account/budget";
import { program, readOutput } from "@/lib/runner/native";
import { isCompiled } from "@/lib/runner/languages";
import { parseTests } from "@/lib/runner/tests";
import { MAX_CODE_CHARACTERS } from "@/lib/interview/limits";

export const maxDuration = 60;
export async function GET() {
  return Response.json(
    { enabled: !!process.env.SIGNAL_COMPILER_SNAPSHOT },
    { headers: { "Cache-Control": "no-store" } },
  );
}
function fail(error: string, status: number) {
  return Response.json({ error }, { status });
}
export async function POST(request: Request) {
  const snapshotId = process.env.SIGNAL_COMPILER_SNAPSHOT;
  if (!snapshotId)
    return fail(
      "Cloud compilers are offline. JavaScript, TypeScript and Python run in your browser.",
      503,
    );
  if (request.headers.get("origin") !== siteOrigin())
    return fail("Open Signal on its main site.", 403);
  const account = await identity().catch(() => null);
  if (account?.state !== "member")
    return fail("Sign in with a beta account to run compiled languages.", 403);
  let job, tests, questionId;
  try {
    const reader = request.body?.getReader();
    if (!reader) return fail("Missing input.", 400);
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 800000) {
        await reader.cancel();
        return fail("Shorten the code or test inputs.", 413);
      }
      chunks.push(value);
    }
    const data = JSON.parse(Buffer.concat(chunks).toString());
    if (
      !isCompiled(data?.language) ||
      typeof data.code !== "string" ||
      data.code.length > MAX_CODE_CHARACTERS ||
      typeof data.questionId !== "string" ||
      !Array.isArray(data.tests)
    )
      return fail("Check your code and selected language.", 400);
    questionId = data.questionId;
    tests = parseTests(JSON.stringify(data.tests));
    job = program(data.language, questionId, data.code, tests);
  } catch (e) {
    return fail(
      e instanceof Error && !(e instanceof SyntaxError)
        ? e.message
        : "Check the test inputs.",
      400,
    );
  }
  let vm: Sandbox | undefined;
  try {
    if (!(await reserveAttempt(account.id, "compiler")))
      return fail(
        "Daily compiler limit reached. Try again after midnight UTC.",
        429,
      );
    request.signal.throwIfAborted();
    vm = await Sandbox.create({
      source: { type: "snapshot", snapshotId },
      networkPolicy: "deny-all",
      persistent: false,
      timeout: 40000,
      signal: request.signal,
    });
    await vm.writeFiles(job.files);
    // Only fixed commands from program() enter bash. Cap compiler and program output before transfer.
    for (const [cmd, seconds] of [
      [job.build, 22],
      [job.run, 4],
    ] as const) {
      const start = Date.now();
      const result = await vm.runCommand(
        "bash",
        [
          "-c",
          `set -o pipefail; ulimit -c 0; timeout -k 1 ${seconds} bash -c '${cmd}' 2>&1 | head -c 65536`,
        ],
        { signal: request.signal },
      );
      const output = await result.stdout();
      if (result.exitCode === 124 || result.exitCode === 137)
        return fail("Time limit exceeded.", 422);
      if (Buffer.byteLength(output) >= 65536)
        return fail(
          "Too much output. Reduce logging or shorten the tests.",
          422,
        );
      if (result.exitCode !== 0)
        return fail(
          output.trim().slice(0, 3000) ||
            "Execution failed. Check your solution.",
          422,
        );
      if (cmd === job.run) {
        try {
          return Response.json(
            readOutput(questionId, tests, output, Date.now() - start),
          );
        } catch {
          return fail(
            "Could not read the return values. Check the solve signature and output.",
            422,
          );
        }
      }
    }
  } catch {
    return fail("Compiler unavailable. Please try again later.", 503);
  } finally {
    await vm?.stop().catch(() => {});
  }
  return fail("Run incomplete.", 500);
}
