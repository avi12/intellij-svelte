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

/**
 * Runs the dev loop until it ends, and ends with its exit code. An edit of its crates builds it again and starts the
 * new one in its place; the IDE stays as it is.
 *
 * @example
 *   runDevLoop({ values, cli: fileURLToPath(import.meta.url) });
 */
export function runDevLoop({ values, cli }: { values: Arguments["values"]; cli: string }) {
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
  supervisor.on("exit", code => {
    process.exitCode = code ?? 1;
  });
}
