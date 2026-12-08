// `dev` is a native program (`tooling/crates/host-hot`): it watches, and runs this CLI again only to
// prepare the host project. This starts it, building it first when no package holds one.

import { spawn } from "node:child_process";
import path from "node:path";

import type { Arguments } from "#src/cli/arguments.js";
import { Binary, BINARY_VARIABLES, ensureServerBinary, WORKSPACE } from "#src/dev/native/processes/binary.js";
import { superviseBinary } from "#src/dev/native/processes/supervise.js";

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
  const flags = loopArguments({
    values,
    cli,
    node: process.execPath
  });
  const loops = superviseBinary({
    name: Binary.LOOP,
    binary: ensureServerBinary({ name: Binary.LOOP }),
    start({ copy, isReplacement }) {
      // The end of its input asks a loop to hand over
      return spawn(copy, [...flags, "--supervised", ...(isReplacement ? ["--adopt"] : [])], {
        stdio: ["pipe", "inherit", "inherit"]
      });
    },
    retire: loop => loop.stdin?.end(),
    isExclusive: true,
    onExit(code) {
      loops.close();
      process.exitCode = code ?? 1;
    },
    isWatched:
      process.env[BINARY_VARIABLES[Binary.LOOP]] === undefined && !WORKSPACE.split(path.sep).includes("node_modules")
  });
}
