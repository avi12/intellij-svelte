import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** The environment variable that names a `svelte-hot` binary built elsewhere. */
const BINARY_ENV = "INTELLIJ_SVELTE_HOT";
const WORKSPACE = fileURLToPath(new URL("../../../native", import.meta.url));
const MANIFEST = "Cargo.toml";

/** The package's binaries: the plugin's dev server and the dev server of web view pages. */
export const Binary = {
  PLUGIN: "svelte-hot",
  PAGES: "web-hot"
} as const;

/** The environment variable that names each binary when it is built elsewhere. */
const BINARY_VARIABLES = {
  [Binary.PLUGIN]: BINARY_ENV,
  [Binary.PAGES]: "INTELLIJ_SVELTE_WEB_HOT"
} as const;

/** Where the binary comes from, which tests replace. */
export interface BinarySource {
  name?: (typeof Binary)[keyof typeof Binary];
  env?: NodeJS.ProcessEnv;
  workspace?: string;
  /** Runs `cargo` in the workspace. */
  cargo?: (run: { args: string[]; cwd: string }) => {
    status: number | null;
    error?: Error | undefined;
  };
}

function runCargo({ args, cwd }: { args: string[]; cwd: string }) {
  return spawnSync("cargo", args, {
    cwd,
    stdio: "inherit"
  });
}

function releaseBinary({ workspace, name }: { workspace: string; name: string }) {
  const executable = process.platform === "win32" ? `${name}.exe` : name;
  return path.join(workspace, "target", "release", executable);
}

/**
 * A binary of the package, `svelte-hot` unless `name` says: the one its variable names, else the release build.
 *
 * @returns Its absolute path.
 * @throws {Error} When there is none, saying how to build it.
 * @example
 *   const server = spawn(serverBinary(), serverArguments);
 */
export function serverBinary({ name = Binary.PLUGIN, env = process.env, workspace = WORKSPACE }: BinarySource = {}) {
  const variable = BINARY_VARIABLES[name];
  const named = env[variable];
  const binary =
    named ??
    releaseBinary({
      workspace,
      name
    });
  if (!existsSync(binary)) {
    const fix =
      named === undefined
        ? `run \`cargo build --release\` in ${workspace}, or set ${variable}`
        : `${variable} names it: point it at a built binary, or unset it`;
    throw new Error(`no ${name} binary at ${binary}: ${fix}`);
  }

  return binary;
}

/**
 * {@link serverBinary}, built with `cargo` first when the package's own is missing. A binary the environment names is
 * never built.
 *
 * @returns Its absolute path.
 * @throws {Error} When it is missing and cannot be built, saying what to install or run.
 * @example
 *   ensureServerBinary();
 */
export function ensureServerBinary({
  name = Binary.PLUGIN,
  env = process.env,
  workspace = WORKSPACE,
  cargo = runCargo
}: BinarySource = {}) {
  const source = {
    name,
    env,
    workspace
  };
  const variable = BINARY_VARIABLES[name];
  const built = releaseBinary({
    workspace,
    name
  });
  const isBuildNeeded = env[variable] === undefined && !existsSync(built);
  if (!isBuildNeeded) {
    return serverBinary(source);
  }

  if (!existsSync(path.join(workspace, MANIFEST))) {
    throw new Error(
      `no ${name} sources in ${workspace}: reinstall intellij-svelte, or set ${variable} to a built binary`
    );
  }

  console.log(`Building ${name}, a dev server, in ${workspace} (once)`);
  const { status, error } = cargo({
    // The target folder is named, so a CARGO_TARGET_DIR of the environment does not move the binary elsewhere
    args: ["build", "--release", "--locked", "--package", name, "--target-dir", path.join(workspace, "target")],
    cwd: workspace
  });
  if (error !== undefined) {
    throw new Error(
      `cannot build ${name}: cargo did not start (${error.message}); install Rust from https://rustup.rs, or set ${variable}`
    );
  }

  if (status !== 0) {
    throw new Error(`cannot build ${name}: \`cargo build --release\` failed in ${workspace} (see its output above)`);
  }

  return serverBinary(source);
}
