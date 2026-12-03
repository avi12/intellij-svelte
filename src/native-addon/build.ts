import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";

import { buildPackage, type CargoRun, runCargo, WORKSPACE } from "#src/dev/native/binary.js";

import {
  ADDON_DIRECTORY,
  ADDON_ENV,
  ADDON_PACKAGE,
  ADDON_TARGETS,
  addonFileName,
  addonTargetFileName,
  cargoArtifactName
} from "./platform.ts";

/** The folder of the package that holds the addons CI built for every target, named as they ship. */
const PREBUILT_DIRECTORY = "prebuilt";

/** Where the addon comes from, which tests replace. */
export interface AddonSource {
  env?: NodeJS.ProcessEnv;
  workspace?: string;
  cargo?: CargoRun;
}

/**
 * The addon for this machine, built with `cargo` when the package's own is missing; one `INTELLIJ_SVELTE_ADDON`
 * names is never built.
 *
 * @returns The library's absolute path: the one a dev run watches.
 * @throws {Error} When it is missing and cannot be built, saying what to install or run.
 * @example
 *   const artifact = ensureAddonBuild();
 */
export function ensureAddonBuild({ env = process.env, workspace = WORKSPACE, cargo = runCargo }: AddonSource = {}) {
  const named = env[ADDON_ENV];
  if (named !== undefined) {
    if (!existsSync(named)) {
      throw new Error(`no runtime addon at ${named}: ${ADDON_ENV} names it, point it at a built one or unset it`);
    }

    return path.resolve(named);
  }

  const built = path.join(workspace, "target", "release", cargoArtifactName());
  if (!existsSync(built)) {
    buildPackage({
      name: ADDON_PACKAGE,
      workspace,
      cargo,
      variable: ADDON_ENV,
      what: "the plugin's Node addon"
    });
  }

  if (!existsSync(built)) {
    throw new Error(`cargo built ${ADDON_PACKAGE} but wrote no ${built}`);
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
