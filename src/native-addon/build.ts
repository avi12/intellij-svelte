import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";

import { buildPackage, type CargoRun, runCargo, WORKSPACE } from "#src/dev/native/binary.js";

import {
  Addon,
  ADDON_DIRECTORY,
  ADDON_TARGETS,
  addonFileName,
  addonTargetFileName,
  cargoArtifactName
} from "./platform.ts";
import type { AddonDescription } from "./platform.ts";

/** The folder of the package that holds the addons CI built for every target, named as they ship. */
const PREBUILT_DIRECTORY = "prebuilt";

/** Where the addon comes from, which tests replace. */
export interface AddonSource {
  env?: NodeJS.ProcessEnv;
  workspace?: string;
  cargo?: CargoRun;
}

/**
 * An addon for this machine, the runtime addon unless `addon` says: built with `cargo` when the package's own is
 * missing; one its variable names is never built.
 *
 * @returns The library's absolute path: the one a dev run watches.
 * @throws {Error} When it is missing and cannot be built, saying what to install or run.
 * @example
 *   const artifact = ensureAddonBuild({ addon: Addon.TOOLCHAIN });
 */
export function ensureAddonBuild({
  addon = Addon.RUNTIME,
  env = process.env,
  workspace = WORKSPACE,
  cargo = runCargo
}: AddonSource & { addon?: AddonDescription } = {}) {
  const { name, variable, what } = addon;
  const named = env[variable];
  if (named !== undefined) {
    if (!existsSync(named)) {
      throw new Error(`no ${name} at ${named}: ${variable} names it, point it at a built one or unset it`);
    }

    return path.resolve(named);
  }

  const built = path.join(workspace, "target", "release", cargoArtifactName({ addon }));
  if (!existsSync(built)) {
    buildPackage({
      name,
      workspace,
      cargo,
      variable,
      what
    });
  }

  if (!existsSync(built)) {
    throw new Error(`cargo built ${name} but wrote no ${built}`);
  }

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
export function copyAddons({ outDir, ...source }: AddonSource & { outDir: string }) {
  const workspace = source.workspace ?? WORKSPACE;
  const directory = path.join(outDir, ADDON_DIRECTORY);
  mkdirSync(directory, { recursive: true });
  const host = addonFileName();
  const copied: string[] = [];
  for (const target of ADDON_TARGETS) {
    const name = addonTargetFileName(target);
    const prebuilt = path.join(workspace, PREBUILT_DIRECTORY, name);
    const isPrebuilt = existsSync(prebuilt);
    const isOtherTarget = !isPrebuilt && name !== host;
    if (isOtherTarget) {
      continue;
    }

    const file = isPrebuilt
      ? prebuilt
      : ensureAddonBuild({
          ...source,
          workspace
        });
    copyFileSync(file, path.join(directory, name));
    copied.push(target);
  }

  return copied;
}
