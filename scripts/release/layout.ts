// What a release is made of, for the scripts that build, fetch and pack it. Node alone runs them: CI installs nothing.
import { readFileSync } from "node:fs";
import path from "node:path";

import { Binary, WORKSPACE } from "#src/dev/native/processes/binary.js";
import { platformPackageName } from "#src/native-addon/building/prebuilt.js";
import {
  Addon,
  ADDON_TARGETS,
  addonTargetFileName,
  executableName,
  PREBUILT_DIRECTORY
} from "#src/native-addon/platform.js";

/** The folder of the platform packages' tarballs, which CI packs: only there does a program stay executable. */
export const TARBALL_DIRECTORY = "native/tarballs";

const VERSION_FIELD = /^ {2}"version": "([^"]+)"/mu;

/**
 * The package's own version, which every platform package shares.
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
 * The files of one target's platform package: the toolchain addon and the dev servers.
 *
 * @example
 *   const files = platformFileNames("win32-x64"); // ["toolchain-addon.win32-x64.node", "svelte-hot.exe", ...]
 */
export function platformFileNames(target: string) {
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
 * target, which plugins ship, and the tarball of every platform package.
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
    `${TARBALL_DIRECTORY}/${platformPackageName(target)}-${version}.tgz`
  ]);
}
