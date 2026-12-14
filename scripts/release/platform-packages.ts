import { execFileSync } from "node:child_process";
import { chmodSync, copyFileSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

import { WORKSPACE } from "#src/dev/native/processes/binary.js";
// Packs `@intellij-svelte/<target>` from the files CI built, one folder per target:
// node scripts/release/platform-packages.ts <folder>
// It runs on Linux in CI, since a tarball packed on Windows loses the programs' executable bit.
import { NodePlatform } from "#src/lib/node-platform.js";
import { PLATFORM_PACKAGE_FOLDER, platformPackageName } from "#src/native-addon/building/prebuilt.js";
import { ADDON_TARGETS } from "#src/native-addon/platform.js";

import { packageVersion, platformFileNames, TARBALL_DIRECTORY } from "./layout.ts";

const EXECUTABLE = 0o755;
const STAGING = "native/platforms";

/**
 * Writes one target's platform package into `directory`.
 *
 * @param options - The target, the folder of the files built for it, the folder to write and the version.
 * @throws {Error} When a file of the package was not built.
 * @example
 *   writePlatformPackage({ target: "linux-x64", from: "built/linux-x64", directory: "out", version: "0.1.0" });
 */
export function writePlatformPackage({
  target,
  from,
  directory,
  version
}: {
  target: string;
  from: string;
  directory: string;
  version: string;
}) {
  const [platform, cpu] = target.split("-");
  const programs = path.join(directory, PLATFORM_PACKAGE_FOLDER);
  mkdirSync(programs, { recursive: true });
  for (const name of platformFileNames(target)) {
    const file = path.join(programs, name);
    copyFileSync(path.join(from, name), file);
    chmodSync(file, EXECUTABLE);
  }

  const manifest = {
    name: platformPackageName(target),
    version,
    description: `The programs intellij-svelte runs on ${target}`,
    license: "Apache-2.0",
    repository: {
      type: "git",
      url: "git+https://github.com/avi12/intellij-svelte.git"
    },
    os: [platform],
    cpu: [cpu],
    // Built against glibc: a system with another C library builds with cargo
    ...(platform === NodePlatform.LINUX ? { libc: ["glibc"] } : {}),
    files: [PLATFORM_PACKAGE_FOLDER]
  };
  writeFileSync(path.join(directory, "package.json"), `${JSON.stringify(manifest, null, 2)}\n`);
}

function main() {
  const [source] = process.argv.slice(2);
  if (source === undefined) {
    throw new Error("name the folder of the built files: node scripts/release/platform-packages.ts <folder>");
  }

  const tarballs = path.join(WORKSPACE, TARBALL_DIRECTORY);
  mkdirSync(tarballs, { recursive: true });
  const version = packageVersion();
  for (const target of ADDON_TARGETS) {
    const directory = path.join(WORKSPACE, STAGING, target);
    rmSync(directory, {
      recursive: true,
      force: true
    });
    writePlatformPackage({
      target,
      from: path.resolve(source, target),
      directory,
      version
    });
    execFileSync("npm", ["pack", "--pack-destination", tarballs], {
      cwd: directory,
      stdio: "inherit"
    });
  }
}

if (import.meta.main) {
  main();
}
