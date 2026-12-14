// What a release is made of, for the scripts that build, fetch and pack it. Node alone runs them: CI installs nothing.
import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import path from "node:path";

import { Binary, WORKSPACE } from "#src/dev/native/processes/binary.js";
import {
  Addon,
  ADDON_TARGETS,
  addonTargetFileName,
  executableName,
  PREBUILT_DIRECTORY
} from "#src/native-addon/platform.js";

/** The folder of each target's archive of developer binaries, which CI packs: only there does a program stay executable. */
export const ARCHIVE_DIRECTORY = "native/archives";

const VERSION_FIELD = /^ {2}"version": "([^"]+)"/mu;

/**
 * The package's own version, which every archive of a release shares.
 *
 * @example
 *   const version = packageVersion();
 */
export function packageVersion() {
  const [, version] = VERSION_FIELD.exec(readFileSync(path.join(WORKSPACE, "package.json"), "utf8")) ?? [];
  if (version === undefined) {
    throw new Error("package.json has no version: add one");
  }

  return version;
}

/**
 * The name of one target's archive of developer binaries, as the GitHub release holds it.
 *
 * @example
 *   archiveName({ target: "linux-arm64", version: "0.1.0" }); // "intellij-svelte-linux-arm64-0.1.0.tgz"
 */
export function archiveName({ target, version }: { target: string; version: string }) {
  return `intellij-svelte-${target}-${version}.tgz`;
}

/**
 * The files of one target's archive: the toolchain addon and the dev servers.
 *
 * @example
 *   const files = archiveFileNames("win32-x64"); // ["toolchain-addon.win32-x64.node", "svelte-hot.exe", ...]
 */
export function archiveFileNames(target: string) {
  const [platform] = target.split("-");
  return [
    addonTargetFileName({
      addon: Addon.TOOLCHAIN,
      target
    }),
    ...Object.values(Binary).map(name =>
      executableName({
        name,
        ...(platform === undefined ? {} : { platform })
      })
    )
  ];
}

/**
 * The files a release must hold before it is packed, from the package's folder: the runtime, devices and GPU addons of every
 * target, which plugins ship, and every target's archive of developer binaries.
 *
 * @example
 *   const missing = releaseFiles("0.1.0").filter(file => !existsSync(file));
 */
export function releaseFiles(version: string) {
  return ADDON_TARGETS.flatMap(target => [
    ...[Addon.RUNTIME, Addon.DEVICES, Addon.GPU].map(
      addon =>
        `${PREBUILT_DIRECTORY}/${addonTargetFileName({
          addon,
          target
        })}`
    ),
    `${ARCHIVE_DIRECTORY}/${archiveName({
      target,
      version
    })}`
  ]);
}

/**
 * The `binaries.json` a published package carries: each target's archive with its checksum and size, which the install
 * verifies before it unpacks one.
 *
 * @example
 *   writeFileSync("binaries.json", JSON.stringify(binariesManifest({ directory: WORKSPACE, version: "0.1.0" })));
 */
export function binariesManifest({ directory, version }: { directory: string; version: string }) {
  const assets = Object.fromEntries(
    ADDON_TARGETS.map(target => {
      const file = archiveName({
        target,
        version
      });
      const archive = path.join(directory, ARCHIVE_DIRECTORY, file);
      return [
        target,
        {
          file,
          sha256: createHash("sha256").update(readFileSync(archive)).digest("hex"),
          size: statSync(archive).size
        }
      ];
    })
  );
  return {
    version,
    assets
  };
}
