// `dev` is a native program (`tooling/crates/host-hot`): it watches, and runs this CLI again only to
// prepare the host project. This starts it, building it first when the package has none yet.

import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

import type { Arguments } from "#src/cli/arguments.js";
import { WORKSPACE } from "#src/dev/native/binary.js";
import { superviseBinary } from "#src/dev/native/supervise.js";

const BINARY = "host-hot";
/** The environment variable that names a `host-hot` binary built elsewhere. */
const BINARY_VARIABLE = "INTELLIJ_SVELTE_HOST_HOT";

function loopBinary() {
  const named = process.env[BINARY_VARIABLE];
  if (named !== undefined) {
    return named;
  }

  const target = path.join(WORKSPACE, "target");
  const executable = process.platform === "win32" ? `${BINARY}.exe` : BINARY;
  const binary = path.join(target, "release", executable);
  if (existsSync(binary)) {
    return binary;
  }

  console.log(`Building ${BINARY}, the dev loop, in ${WORKSPACE} (once)`);
  const { status, error } = spawnSync(
    "cargo",
    ["build", "--release", "--locked", "--package", BINARY, "--target-dir", target],
    {
      cwd: WORKSPACE,
      stdio: "inherit"
    }
  );
  if (error !== undefined) {
    throw new Error(
      `cannot build ${BINARY}: cargo did not start (${error.message}); install Rust from https://rustup.rs, or set ${BINARY_VARIABLE}`
    );
  }

  if (status !== 0) {
    throw new Error(`cannot build ${BINARY}: \`cargo build --release\` failed in ${WORKSPACE} (see its output above)`);
  }

  return binary;
}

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
  return ["--node", node, "--cli", cli, ...flags, ...(values.sandbox ? ["--sandbox"] : [])];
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
    name: BINARY,
    binary: loopBinary(),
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
    isWatched: process.env[BINARY_VARIABLE] === undefined && !WORKSPACE.split(path.sep).includes("node_modules")
  });
}
