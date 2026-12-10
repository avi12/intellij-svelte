import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { platformFile } from "#src/native-addon/building/prebuilt.js";
import { executableName } from "#src/native-addon/platform.js";

/** The environment variable that names a `svelte-hot` binary built elsewhere. */
const BINARY_ENV = "INTELLIJ_SVELTE_HOT";
/** The Rust workspace of the package: the package's own folder. */
export const WORKSPACE = path.resolve(fileURLToPath(new URL("../../../..", import.meta.url)));

/** Where the workspace keeps what: crates a built plugin runs in `native/`, build and dev tooling in `tooling/`. */
export const CargoLayout = {
  MANIFEST: "Cargo.toml",
  LOCK: "Cargo.lock",
  CRATE_FOLDERS: ["native/crates", "tooling/crates"],
  /** The crates of the servers `dev` runs, which a running one cannot replace. */
  SERVER_CRATES: "tooling/crates"
} as const;

/** The package's binaries: the plugin's dev server, that of web view pages, the host's dev loop and what runs both. */
export const Binary = {
  PLUGIN: "svelte-hot",
  PAGES: "web-hot",
  LOOP: "host-hot",
  SUPERVISOR: "intellij-dev"
} as const;

/** The environment variable that names each binary when it is built elsewhere. */
export const BINARY_VARIABLES = {
  [Binary.PLUGIN]: BINARY_ENV,
  [Binary.PAGES]: "INTELLIJ_SVELTE_WEB_HOT",
  [Binary.LOOP]: "INTELLIJ_SVELTE_HOST_HOT",
  [Binary.SUPERVISOR]: "INTELLIJ_SVELTE_SUPERVISOR"
} as const;

/** Runs `cargo` in a folder, which tests replace. */
export type CargoRun = (run: { args: string[]; cwd: string }) => {
  status: number | null;
  error?: Error | undefined;
};

/** Where the binary comes from, which tests replace. */
export interface BinarySource {
  name?: (typeof Binary)[keyof typeof Binary];
  env?: NodeJS.ProcessEnv;
  workspace?: string;
  /** Runs `cargo` in the workspace. */
  cargo?: CargoRun;
}

/**
 * Runs `cargo` in a folder, its output on the terminal.
 *
 * @returns How it ended.
 * @example
 *   const { status } = runCargo({ args: ["build"], cwd: WORKSPACE });
 */
export function runCargo({ args, cwd }: { args: string[]; cwd: string }) {
  return spawnSync("cargo", args, {
    cwd,
    stdio: "inherit"
  });
}

function releaseBinary({ workspace, name }: { workspace: string; name: string }) {
  return path.join(workspace, "target", "release", executableName({ name }));
}

/** The package's own build when there is one, else the platform package's, else where a build would write it. */
function packagedBinary({ workspace, name }: { workspace: string; name: string }) {
  const built = releaseBinary({
    workspace,
    name
  });
  if (existsSync(built)) {
    return built;
  }

  return (
    platformFile({
      workspace,
      fileName: executableName({ name })
    }) ?? built
  );
}

/**
 * A binary of the package, `svelte-hot` unless `name` says: the one its variable names, else the release build, else the
 * platform package's.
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
    packagedBinary({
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
  const isBuildNeeded =
    env[variable] === undefined &&
    !existsSync(
      packagedBinary({
        workspace,
        name
      })
    );
  if (!isBuildNeeded) {
    return serverBinary(source);
  }

  buildPackage({
    name,
    workspace,
    cargo,
    variable,
    what: "a dev server"
  });
  return serverBinary(source);
}

/**
 * Builds a package of the workspace with `cargo build --release --locked`, into the workspace's own `target`.
 *
 * @param options - The package, the workspace, how `cargo` runs, the variable that names a build made elsewhere and
 *   what the package is, for the messages.
 * @throws {Error} When the sources are missing, `cargo` does not start or the build fails, saying what to do.
 * @example
 *   buildPackage({ name: "runtime-addon", workspace: WORKSPACE, cargo: runCargo, variable: "X", what: "the addon" });
 */
export function buildPackage({
  name,
  workspace,
  cargo,
  variable,
  what
}: {
  name: string;
  workspace: string;
  cargo: CargoRun;
  variable: string;
  what: string;
}) {
  if (!existsSync(path.join(workspace, CargoLayout.MANIFEST))) {
    throw new Error(`no ${name} sources in ${workspace}: reinstall intellij-svelte, or set ${variable} to a built one`);
  }

  console.log(`Building ${name}, ${what}, in ${workspace}`);
  const { status, error } = cargo({
    // The target folder is named, so a CARGO_TARGET_DIR of the environment does not move the build elsewhere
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
}
