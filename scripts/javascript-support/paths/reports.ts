import { type ChildProcess, spawn } from "node:child_process";
import { once } from "node:events";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { FRAMEWORK_ROOT } from "./project.ts";
import { DONE_KEY, type Report, REPORT_PREFIX, reportSchema } from "./wire.ts";

const LINE_BREAK = /\r?\n/u;
const POLL_MS = 25;
const RUN_MS = 60_000;
const HARNESS = path.join(import.meta.dirname, "harness.ts");

/**
 * A Node process with the harness loaded, and what its sources reported.
 *
 * @param options - The module it runs with its arguments, what goes before it, its environment, and the Node to run.
 */
export function startReporter({
  args,
  before = [],
  env = {},
  node = process.env["JAVASCRIPT_SUPPORT_NODE"] ?? process.execPath
}: {
  args: readonly string[];
  before?: readonly string[];
  env?: NodeJS.ProcessEnv;
  node?: string;
}) {
  const reports: Report[] = [];
  const log: string[] = [];
  const child: ChildProcess = spawn(node, [...before, "--import", pathToFileURL(HARNESS).href, ...args], {
    cwd: FRAMEWORK_ROOT,
    env: {
      ...process.env,
      ...env,
      FORCE_COLOR: "0",
      NO_COLOR: "1"
    },
    stdio: ["pipe", "pipe", "pipe"]
  });
  let pending = "";
  let isOver = false;
  const ended = once(child, "exit").then(() => {
    isOver = true;
  });
  child.stdout?.on("data", (chunk: Buffer) => {
    const lines = `${pending}${chunk.toString()}`.split(LINE_BREAK);
    pending = lines.pop() ?? "";
    for (const line of lines) {
      if (line.startsWith(REPORT_PREFIX)) {
        reports.push(reportSchema.parse(JSON.parse(line.slice(REPORT_PREFIX.length))));
      } else {
        log.push(line);
      }
    }
  });
  child.stderr?.on("data", (chunk: Buffer) => log.push(chunk.toString()));
  return {
    reports,
    log,
    /** Waits until `isEnough`, the process ends or the time is up. */
    async until({ isEnough, timeout }: { isEnough: () => boolean; timeout: number }) {
      const deadline = Date.now() + timeout;
      while (!isEnough() && !isOver && Date.now() < deadline) {
        await new Promise(resolve => setTimeout(resolve, POLL_MS));
      }
    },
    async stop() {
      child.kill();
      await ended;
    }
  };
}

/** Runs a program with the harness until every source was loaded, or it ends. */
export async function reportsOf({ args, before = [] }: { args: readonly string[]; before?: readonly string[] }) {
  const run = startReporter({
    args,
    before
  });
  try {
    await run.until({
      isEnough: () => run.reports.some(({ key }) => key === DONE_KEY),
      timeout: RUN_MS
    });
    return {
      reports: run.reports,
      log: run.log
    };
  } finally {
    await run.stop();
  }
}
