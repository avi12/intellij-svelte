import { tmpdir } from "node:os";
import path from "node:path";

import { ensureAddonBuild } from "#src/native-addon/building/build.js";
import { isAddonInstalled } from "#src/native-addon/current.js";
import type { AddonExports } from "#src/native-addon/index.js";
import { contentHash, loadHashedCopy, RUNTIME_ADDON } from "#src/native-addon/load.js";

// The addon as a build asks it: built when missing or stale, and loaded from a copy of its own so cargo can write the next
// one while a dev run holds this one. A rebuild is picked up by the next stylesheet.

const CACHE_FOLDER = "intellij-svelte-build-addon";

let loaded:
  | {
      addon: AddonExports;
      hash: string;
    }
  | undefined;

/**
 * The current build of the runtime addon, for what runs while a plugin is built.
 *
 * @returns The addon's exports.
 * @throws {Error} When it is missing and cannot be built, saying what to install or run.
 * @example
 *   const check = buildAddon().checkStylesheet({ file: "a.css", css, isScoped: false });
 */
export function buildAddon() {
  // The dev server runs inside the IDE's Node, which a compile of the addon would stall: `prepare` rebuilds for it
  const file = ensureAddonBuild({ isStaleRebuilt: !isAddonInstalled() });
  if (loaded?.hash !== contentHash(file)) {
    loaded = loadHashedCopy({
      file,
      kind: RUNTIME_ADDON,
      cacheDir: path.join(tmpdir(), CACHE_FOLDER)
    });
  }

  return loaded.addon;
}
