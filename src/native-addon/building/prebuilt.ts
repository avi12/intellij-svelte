// The developer binaries of an installed package (the toolchain addon and the dev servers): on their first need, or with
// `intellij-svelte fetch`, `scripts/install/install-binaries.mjs` downloads this machine's from the GitHub release and
// prints the folder that holds them. A clone of the repository has no `binaries.json` and builds them with cargo.

import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

/** The manifest of a published package that names each target's archive and its checksum. */
export const BINARIES_MANIFEST = "binaries.json";

/** The script that downloads the binaries, from the package's folder. */
const INSTALL_SCRIPT = "scripts/install/install-binaries.mjs";

const folders = new Map<string, string | undefined>();

/**
 * Downloads the developer binaries of the package at `workspace` unless they are there, printing one progress line while
 * it does: this machine's (or INTELLIJ_SVELTE_TARGET's), else each of `targets` (`linux-x64`, a comma list, `all`).
 *
 * @returns The folders that hold them, one per target, or none in a clone of the repository.
 * @throws {Error} When the download fails, saying why.
 * @example
 *   const [folder] = fetchBinaries({ workspace: WORKSPACE });
 */
export function fetchBinaries({ workspace, targets = [] }: { workspace: string; targets?: string[] }) {
  if (!existsSync(path.join(workspace, BINARIES_MANIFEST))) {
    return [];
  }

  const output = execFileSync(
    process.execPath,
    [path.join(workspace, INSTALL_SCRIPT), ...targets.flatMap(target => ["--target", target])],
    {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "inherit"]
    }
  );
  return output.split(/\r?\n/u).filter(line => line !== "");
}

/**
 * A developer binary of this machine's target in the package at `workspace`, downloaded on its first need.
 *
 * @returns Its absolute path, or `undefined` when the package has none (a clone of the repository, or a failed download).
 * @example
 *   const server = platformFile({ workspace: WORKSPACE, fileName: "svelte-hot" });
 */
export function platformFile({ workspace, fileName }: { workspace: string; fileName: string }) {
  if (!folders.has(workspace)) {
    let folder: string | undefined;
    try {
      [folder] = fetchBinaries({ workspace });
    } catch {
      // The script said why; a cargo build is the fallback
    }

    folders.set(workspace, folder);
  }

  const folder = folders.get(workspace);
  if (folder === undefined) {
    return;
  }

  const file = path.join(folder, fileName);
  return existsSync(file) ? file : undefined;
}
