import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { AddonExports } from "./exports.ts";
import { loadAddonFile, RUNTIME_ADDON } from "./load.ts";
import { Addon, ADDON_DIRECTORY, addonFileName, cargoArtifactName, PREBUILT_DIRECTORY } from "./platform.ts";
import type { AddonDescription } from "./platform.ts";

/** Called with the new addon after a swap. */
export type AddonSwapListener = (addon: AddonExports) => void;

/** The current addon and the swap listeners, shared by every copy of this module a dev run serves. */
interface AddonState {
  current: AddonExports | undefined;
  listeners: Set<AddonSwapListener>;
}

// The dev runtime installs the addon from its own copy of this module and a linked framework's modules are served as
// fresh ones on a rebuild, so the state they share sits on the global scope under one name
declare global {
  var intellijSvelteAddon: AddonState | undefined;
}

function addonState() {
  globalThis.intellijSvelteAddon ??= {
    current: undefined,
    listeners: new Set()
  };
  return globalThis.intellijSvelteAddon;
}

/**
 * The addon the plugin ships, beside its bundle: `native/` next to the file Node runs, or the file `INTELLIJ_SVELTE_ADDON`
 * names.
 *
 * @example
 *   const file = shippedAddonFile();
 */
export function shippedAddonFile({
  addon = Addon.RUNTIME,
  env = process.env,
  entry = process.argv[1] ?? ""
}: {
  addon?: AddonDescription;
  env?: NodeJS.ProcessEnv;
  entry?: string;
} = {}) {
  const named = env[addon.variable];
  if (named !== undefined) {
    return named;
  }

  const shipped = path.join(path.dirname(entry), ADDON_DIRECTORY, addonFileName({ addon }));
  // Outside a plugin (a test of the project's components) the package's own builds answer
  const workspace = path.resolve(fileURLToPath(import.meta.url), "../../..");
  const fallbacks = [
    path.join(workspace, "target", "release", cargoArtifactName({ addon })),
    path.join(workspace, PREBUILT_DIRECTORY, addonFileName({ addon }))
  ];
  return [shipped, ...fallbacks].find(file => existsSync(file)) ?? shipped;
}

/**
 * The runtime addon's current exports. The first call loads the one shipped beside the bundle; in a dev run the dev
 * server has loaded the build already, and a rebuild replaces it (see {@link onAddonSwap}).
 * Read it on every use rather than keeping it: what it returns changes on a swap.
 *
 * @returns The addon's exports.
 * @throws {Error} When the plugin ships no addon for this platform, naming the file looked for.
 * @example
 *   import { runtimeAddon } from "intellij-svelte/native-addon";
 *   console.log(runtimeAddon().addonVersion());
 */
export function runtimeAddon() {
  const state = addonState();
  state.current ??= loadAddonFile({
    file: shippedAddonFile(),
    kind: RUNTIME_ADDON
  });
  return state.current;
}

/**
 * Whether this process has the addon loaded already, as a dev run does: it follows rebuilds by itself, so nothing there
 * runs cargo.
 *
 * @example
 *   ensureAddonBuild({ isStaleRebuilt: !isAddonInstalled() });
 */
export function isAddonInstalled() {
  return addonState().current !== undefined;
}

/**
 * Calls `listener` with the new exports whenever a dev run swaps in a rebuilt addon. Objects made by the old one
 * (a `StyleEngine`) keep working on the old code; rebuild them from your own data, which is the state that matters.
 *
 * @returns A function that stops the calls.
 * @example
 *   let engine = new (runtimeAddon().StyleEngine)();
 *   const stop = onAddonSwap(addon => { engine = new addon.StyleEngine(); });
 */
export function onAddonSwap(listener: AddonSwapListener) {
  const { listeners } = addonState();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Makes `addon` the current one; when one was current already, that is a swap and every listener hears of it. A
 * listener that throws is reported and the others still run.
 *
 * @example
 *   installAddon(loadHashedCopy({ file, cacheDir }).addon);
 */
export function installAddon(addon: AddonExports) {
  const state = addonState();
  const isSwap = state.current !== undefined;
  state.current = addon;

  if (!isSwap) {
    return;
  }

  for (const listener of state.listeners) {
    try {
      listener(addon);
    } catch (error) {
      console.error("An onAddonSwap listener failed:", error);
    }
  }
}
