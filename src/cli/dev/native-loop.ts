// `dev` is a native program: `intellij-dev` supervises the loop (`tooling/crates/host-hot`), which watches, and runs
// this CLI again only to prepare the host project. This starts it, and ends with it.

import { spawn } from "node:child_process";

import type { Arguments } from "#src/cli/arguments.js";
import { launchSupervised } from "#src/dev/native/processes/launch.js";

/**
 * The arguments of the native loop for a `dev` command line.
 *
 * @example
 *   loopArguments({ values, cli, node: process.execPath });
 */
export function loopArguments({ values, cli, node }: { values: Arguments["values"]; cli: string; node: string }) {
  const flags = [
    ["--root", values.root],
    ["--ide", values.ide],
    ["--attach", values.attach],
    ["--open", values.open]
  ].flatMap(([name = "", value]) => (value === undefined ? [] : [name, value]));
  const switches = [...(values.sandbox ? ["--sandbox"] : []), ...(values["no-hot-fields"] ? ["--no-hot-fields"] : [])];
  return ["--node", node, "--cli", cli, ...flags, ...switches];
}

// A dev server that ends with any code but 0 was killed or crashed: it starts again, the wait doubling up to the cap
const FIRST_RETRY_MS = 1000;
const LAST_RETRY_MS = 30_000;
const MS_PER_SECOND = 1000;

/**
 * Runs the dev loop until it ends with code 0 (its IDE closed, or another run took over). An edit of its crates builds
 * it again and starts the new one in its place; one that was killed from outside starts again on its own, so the IDE
 * and the user never restart anything.
 *
 * @example
 *   runDevLoop({ values, cli: fileURLToPath(import.meta.url) });
 */
export function runDevLoop({ values, cli }: { values: Arguments["values"]; cli: string }) {
  let wait = FIRST_RETRY_MS;
  function start() {
    const startedAt = Date.now();
    const supervisor = launchSupervised({
      mode: "dev",
      args: loopArguments({
        values,
        cli,
        node: process.execPath
      }),
      // The end of its input, which comes when this process ends, asks it to go
      start: ({ file, args }) => spawn(file, args, { stdio: ["pipe", "inherit", "inherit"] })
    });
    supervisor.on("error", error => {
      console.error(`dev did not start: ${error.message}`);
      process.exitCode = 1;
    });
    supervisor.on("exit", (code, signal) => {
      if (code === 0) {
        process.exitCode = 0;
        return;
      }

      // A run that lasted longer than the cap was healthy: the next failure waits the shortest time again
      const hasRunLong = Date.now() - startedAt > LAST_RETRY_MS;
      const delay = hasRunLong ? FIRST_RETRY_MS : wait;
      wait = Math.min(delay * 2, LAST_RETRY_MS);
      const why = signal ?? `code ${code ?? "none"}`;
      console.error(`dev ended on its own (${why}); starting it again in ${delay / MS_PER_SECOND} s`);
      setTimeout(start, delay);
    });
  }

  start();
}
