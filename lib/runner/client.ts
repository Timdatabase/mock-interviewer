import { isCompiled } from "./languages";
import { MAX_CODE_CHARACTERS } from "../interview/limits";
import { startPythonRun } from "./python-client";
import type { RunRequest, RunResult } from "./types";
export function startRun(request: RunRequest): {
  result: Promise<RunResult>;
  stop: () => void;
} {
  if (request.code.length > MAX_CODE_CHARACTERS || request.tests.length > 30)
    return {
      result: Promise.resolve({
        cases: [],
        logs: [],
        durationMs: 0,
        error: "Use at most 100,000 code characters and 30 tests.",
      }),
      stop() {},
    };
  if (request.language === "python") return startPythonRun(request);
  if (isCompiled(request.language)) {
    const controller = new AbortController();
    const result = fetch("/api/compile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(55000)]),
    })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok)
          return {
            cases: [],
            logs: [],
            durationMs: 0,
            error: data.error || "Compiler unavailable.",
          };
        return data as RunResult;
      })
      .catch(() => ({
        cases: [],
        logs: [],
        durationMs: 0,
        error: controller.signal.aborted
          ? "Run stopped."
          : "Could not reach the compiler. Please retry.",
      }));
    return { result, stop: () => controller.abort() };
  }
  const worker = new Worker("/_runner/runner.js");
  let finish: (result: RunResult) => void;
  let timer: ReturnType<typeof setTimeout>;
  const result = new Promise<RunResult>((resolve) => {
    finish = (data) => {
      clearTimeout(timer);
      worker.terminate();
      resolve(data);
    };
    timer = setTimeout(
      () =>
        finish({
          cases: [],
          logs: [],
          durationMs: 0,
          error: "Runner timed out. Try again or simplify the solution.",
        }),
      12000,
    );
    worker.onmessage = (event) => finish(event.data);
    worker.onerror = () =>
      finish({
        cases: [],
        logs: [],
        durationMs: 0,
        error: "The runner could not load. Refresh the page and try again.",
      });
    worker.postMessage(request);
  });
  return {
    result,
    stop: () =>
      finish({ cases: [], logs: [], durationMs: 0, error: "Run stopped." }),
  };
}
