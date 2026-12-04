// `dev` is a native program (`native/crates/host-hot`): it watches, and runs this CLI again only to
// prepare the host project. This starts it, building it first when the package has none yet.

import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { Arguments } from "#src/cli/arguments.js";

const BINARY = "host-hot";
/** The environment variable that names a `host-hot` binary built elsewhere. */
const BINARY_VARIABLE = "INTELLIJ_SVELTE_HOST_HOT";
const WORKSPACE = fileURLToPath(new URL("../../../native", import.meta.url));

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
 * Runs the dev loop until it ends, and ends with its exit code.
 *
 * @example
 *   runDevLoop({ values, cli: fileURLToPath(import.meta.url) });
 */
export function runDevLoop({ values, cli }: { values: Arguments["values"]; cli: string }) {
  const loop = spawn(
    loopBinary(),
    loopArguments({
      values,
      cli,
      node: process.execPath
    }),
    { stdio: "inherit" }
  );
  loop.on("error", error => {
    console.error(error.message);
    process.exitCode = 1;
  });
  loop.on("exit", code => (process.exitCode = code ?? 1));
}
