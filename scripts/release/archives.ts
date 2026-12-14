// Packs `intellij-svelte-<target>-<version>.tgz`, each target's archive of developer binaries, from the files CI built,
// one folder per target: node scripts/release/archives.ts <folder>
// It runs on Linux in CI, since an archive packed on Windows loses the programs' executable bit.
import { execFileSync } from "node:child_process";
import { chmodSync, copyFileSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";

import { WORKSPACE } from "#src/dev/native/processes/binary.js";
import { ADDON_TARGETS } from "#src/native-addon/platform.js";

import { ARCHIVE_DIRECTORY, archiveFileNames, archiveName, packageVersion } from "./layout.ts";

const EXECUTABLE = 0o755;
const STAGING = "native/staging";

/**
 * Writes one target's archive: its files at the archive's root, each executable.
 *
 * @param options - The target, the folder of the files built for it, the folder to stage them in and the archive to write.
 * @throws {Error} When a file of the archive was not built.
 * @example
 *   writeArchive({ target: "linux-x64", from: "built/linux-x64", staging: "stage", archive: "out/linux-x64.tgz" });
 */
export function writeArchive({
  target,
  from,
  staging,
  archive
}: {
  target: string;
  from: string;
  staging: string;
  archive: string;
}) {
  rmSync(staging, {
    recursive: true,
    force: true
  });
  mkdirSync(staging, { recursive: true });
  const names = archiveFileNames(target);
  for (const name of names) {
    const file = path.join(staging, name);
    copyFileSync(path.join(from, name), file);
    chmodSync(file, EXECUTABLE);
  }

  mkdirSync(path.dirname(archive), { recursive: true });
  execFileSync("tar", ["-czf", path.relative(staging, archive), ...names], {
    cwd: staging,
    stdio: "inherit"
  });
}

function main() {
  const [source] = process.argv.slice(2);
  if (source === undefined) {
    throw new Error("name the folder of the built files: node scripts/release/archives.ts <folder>");
  }

  const version = packageVersion();
  for (const target of ADDON_TARGETS) {
    writeArchive({
      target,
      from: path.resolve(source, target),
      staging: path.join(WORKSPACE, STAGING, target),
      archive: path.join(
        WORKSPACE,
        ARCHIVE_DIRECTORY,
        archiveName({
          target,
          version
        })
      )
    });
  }
}

if (import.meta.main) {
  main();
}
