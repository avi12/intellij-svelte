import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";

import { buildPackage, type CargoRun, runCargo, WORKSPACE } from "#src/dev/native/processes/binary.js";
import {
  Addon,
  ADDON_DIRECTORY,
  ADDON_TARGETS,
  addonFileName,
  addonTargetFileName,
  cargoArtifactName,
  PREBUILT_DIRECTORY
} from "#src/native-addon/platform.js";
import type { AddonDescription } from "#src/native-addon/platform.js";

import { platformFile } from "./prebuilt.ts";
import { isBuildStale, stampBuild } from "./stale.ts";

/** Where the addon comes from, which tests replace. */
export interface AddonSource {
  env?: NodeJS.ProcessEnv;
  workspace?: string;
  cargo?: CargoRun;
}

/**
 * An addon for this machine, the runtime addon unless `addon` says: the one its variable names; else the package's own
 * build, rebuilt when its sources or data changed; else the prebuilt one the package or
 * its platform package holds; else one `cargo` builds
 * now. So only a machine with no prebuilt addon needs Rust.
 *
 * @param options - Which addon, where it comes from, and `isStaleRebuilt: false` where cargo must not run.
 * @returns The library's absolute path: the one a dev run watches.
 * @throws {Error} When it is missing or stale and cannot be built, saying what to install or run.
 * @example
 *   const artifact = ensureAddonBuild({ addon: Addon.TOOLCHAIN });
 */
export function ensureAddonBuild({
  addon = Addon.RUNTIME,
  env = process.env,
  workspace = WORKSPACE,
  cargo = runCargo,
  isStaleRebuilt = true
}: AddonSource & {
  addon?: AddonDescription;
  isStaleRebuilt?: boolean;
} = {}) {
  const { name, variable, what } = addon;
  const named = env[variable];
  if (named !== undefined) {
    if (!existsSync(named)) {
      throw new Error(`no ${name} at ${named}: ${variable} names it, point it at a built one or unset it`);
    }

    return path.resolve(named);
  }

  const built = path.join(workspace, "target", "release", cargoArtifactName({ addon }));
  const isBuilt = existsSync(built);
  if (!isBuilt) {
    const prebuilt = path.join(workspace, PREBUILT_DIRECTORY, addonFileName({ addon }));
    if (existsSync(prebuilt)) {
      return prebuilt;
    }

    const installed = platformFile({
      workspace,
      fileName: addonFileName({ addon })
    });
    if (installed !== undefined) {
      return installed;
    }
  }

  const isCurrent =
    isBuilt &&
    (!isStaleRebuilt ||
      !isBuildStale({
        workspace,
        built
      }));
  if (isCurrent) {
    return built;
  }

  const startedAt = Date.now();
  buildPackage({
    name,
    workspace,
    cargo,
    variable,
    what
  });

  if (!existsSync(built)) {
    throw new Error(`cargo built ${name} but wrote no ${built}`);
  }

  stampBuild({
    built,
    startedAt
  });
  return built;
}

/**
 * Copies the addon of every target the package holds into `native/` beside the bundle, where `runtimeAddon()` looks.
 * The one of this machine comes from {@link ensureAddonBuild} when the package holds none.
 *
 * @param options - The bundle's folder, and where the addon comes from.
 * @returns The targets copied.
 * @throws {Error} When this machine's addon is missing and cannot be built.
 * @example
 *   copyAddons({ outDir: "/plugin/build/host/app" });
 */
export function copyAddons({
  outDir,
  addon = Addon.RUNTIME,
  ...source
}: AddonSource & {
  outDir: string;
  addon?: AddonDescription;
}) {
  const workspace = source.workspace ?? WORKSPACE;
  const directory = path.join(outDir, ADDON_DIRECTORY);
  mkdirSync(directory, { recursive: true });
  const host = addonFileName({ addon });
  const copied: string[] = [];
  for (const target of ADDON_TARGETS) {
    const name = addonTargetFileName({
      addon,
      target
    });
    const prebuilt = path.join(workspace, PREBUILT_DIRECTORY, name);
    // This machine's own build, when it has one, is newer than what CI built
    const isHost = name === host;
    const isMissing = !isHost && !existsSync(prebuilt);
    if (isMissing) {
      continue;
    }

    const file = isHost
      ? ensureAddonBuild({
          ...source,
          addon,
          workspace
        })
      : prebuilt;
    copyFileSync(file, path.join(directory, name));
    copied.push(target);
  }

  return copied;
}
