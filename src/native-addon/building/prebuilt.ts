// The per-platform packages of a release: `@intellij-svelte/<platform>-<arch>`, optional dependencies that hold what only
// the machine that develops runs (the toolchain addon and the dev servers), so installing needs no cargo.

import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import { hostTarget } from "#src/native-addon/platform.js";

/** The npm scope of the platform packages, which keeps them out of the way of the framework itself. */
export const PLATFORM_PACKAGE_SCOPE = "@intellij-svelte";

/** The folder of a platform package that holds its programs and addons. */
export const PLATFORM_PACKAGE_FOLDER = "bin";

/**
 * The name of the package that holds one target's files.
 *
 * @example
 *   platformPackageName("linux-arm64"); // "@intellij-svelte/linux-arm64"
 */
export function platformPackageName(target: string) {
  return `${PLATFORM_PACKAGE_SCOPE}/${target}`;
}

/**
 * A file of this machine's platform package, as installed beside the package in `workspace`.
 *
 * @returns Its absolute path, or `undefined` when the package or the file is not installed.
 * @example
 *   const server = platformFile({ workspace: WORKSPACE, fileName: "svelte-hot" });
 */
export function platformFile({ workspace, fileName }: { workspace: string; fileName: string }) {
  const manifest = `${platformPackageName(hostTarget())}/package.json`;
  const from = createRequire(path.join(workspace, "package.json"));
  let folder: string;
  try {
    folder = path.dirname(from.resolve(manifest));
  } catch (error) {
    const isAbsent = error instanceof Error && "code" in error && error.code === "MODULE_NOT_FOUND";
    if (isAbsent) {
      return;
    }

    throw error;
  }

  const file = path.join(folder, PLATFORM_PACKAGE_FOLDER, fileName);
  return existsSync(file) ? file : undefined;
}
