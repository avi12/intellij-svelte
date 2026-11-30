// What a child process and Gradle printed, cut down to what the console needs.

import { spawn } from "node:child_process";

const LAST_LINES = 12;

/** Runs this CLI again in a child process, and gathers what it printed. */
export function runChild({ args }: { args: readonly string[] }) {
  const { promise, resolve } = Promise.withResolvers<{
    code: number | null;
    output: string;
  }>();
  let output = "";
  // The same CLI, so a regeneration loads the config and the entrypoints in a fresh process, not from this one's cache.
  const child = spawn(process.execPath, [...process.execArgv, ...args], { stdio: ["ignore", "pipe", "pipe"] });
  child.stdout.on("data", (chunk: Buffer) => (output += chunk.toString()));
  child.stderr.on("data", (chunk: Buffer) => (output += chunk.toString()));
  child.on("error", error =>
    resolve({
      code: 1,
      output: error.message
    })
  );
  child.on("exit", code =>
    resolve({
      code,
      output
    })
  );
  return promise;
}

const WHAT_WENT_WRONG = /\* What went wrong:\r?\n([\s\S]*?)\r?\n\* Try:/u;

/** The cause Gradle printed under "What went wrong", or the last lines it printed. */
export function whatWentWrong(output: string) {
  return WHAT_WENT_WRONG.exec(output)?.[1] ?? tail(output);
}

/** The files that kept an edit from applying live, for the console. */
export function forcedByText(files: readonly string[]) {
  return files.length === 0 ? "" : ` (read only as the plugin loads: ${files.join(", ")})`;
}

function tail(output: string) {
  return output.trim().split("\n").slice(-LAST_LINES).join("\n");
}
