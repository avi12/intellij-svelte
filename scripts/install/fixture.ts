// For tests: lays out a package whose developer binaries are already downloaded, as `install-binaries.mjs` leaves it.
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { WORKSPACE } from "#src/dev/native/processes/binary.js";
import { BINARIES_MANIFEST } from "#src/native-addon/building/prebuilt.js";
import { hostTarget } from "#src/native-addon/platform.js";

const SCRIPT = "scripts/install/install-binaries.mjs";
const SHA256 = "0".repeat(64);

/**
 * Gives the package at `workspace` a `binaries.json`, the download script and this machine's binaries folder.
 *
 * @returns The folder to put the binaries in.
 * @example
 *   const programs = downloadedBinaries(workspace);
 */
export function downloadedBinaries(workspace: string) {
  const target = hostTarget();
  const programs = path.join(workspace, "bin", target);
  mkdirSync(programs, { recursive: true });
  mkdirSync(path.join(workspace, path.dirname(SCRIPT)), { recursive: true });
  copyFileSync(path.join(WORKSPACE, SCRIPT), path.join(workspace, SCRIPT));
  writeFileSync(path.join(programs, ".sha256"), SHA256);
  writeFileSync(
    path.join(workspace, BINARIES_MANIFEST),
    JSON.stringify({
      version: "0.0.0",
      assets: {
        [target]: {
          file: `intellij-svelte-${target}-0.0.0.tgz`,
          sha256: SHA256,
          size: 0
        }
      }
    })
  );
  return programs;
}
