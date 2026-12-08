import { existsSync, watch } from "node:fs";
import path from "node:path";

import {
  ADDON_CACHE_DIRECTORY,
  type AddonKind,
  contentHash,
  loadHashedCopy,
  type OpenLibrary,
  openLibrary,
  pruneCopies
} from "#src/native-addon/load.js";

/** How long the build must be quiet before it loads: cargo writes the library in more than one step. */
const QUIET_MS = 300;

/** A dev run's watch of the addon's build. */
interface AddonWatch {
  /** Loads the build now when it changed, as a quiet watch event would; returns whether it swapped. */
  check: () => boolean;
  /** Stops watching; the current addon stays. */
  close: () => void;
}

/**
 * Loads the addon cargo built, then swaps in every rebuild while the dev run lasts: a change of the file loads a copy
 * named by its hash, makes it current and tells the `onAddonSwap` listeners. A build that does not load is reported and
 * the previous addon keeps running. Nothing reloads: not the plugin, the IDE or Node.
 *
 * @param options - The library cargo writes, the folder of the copies and how a library opens.
 * @returns The watch.
 * @throws {Error} When the first build does not load.
 * @example
 *   const addonWatch = watchAddonBuild({ artifact, kind: RUNTIME_ADDON, install: installAddon });
 */
export function watchAddonBuild<Exports>({
  artifact,
  kind,
  install,
  cacheDir = ADDON_CACHE_DIRECTORY,
  open = openLibrary
}: {
  artifact: string;
  kind: AddonKind<Exports>;
  install: (addon: Exports) => void;
  cacheDir?: string;
  open?: OpenLibrary;
}) {
  const first = loadHashedCopy({
    file: artifact,
    kind,
    cacheDir,
    open
  });
  install(first.addon);
  pruneCopies({
    addon: kind.addon,
    cacheDir,
    keep: first.hash
  });
  let loadedHash = first.hash;

  function check() {
    const isUnchanged = !existsSync(artifact) || contentHash(artifact) === loadedHash;
    if (isUnchanged) {
      return false;
    }

    try {
      const next = loadHashedCopy({
        file: artifact,
        kind,
        cacheDir,
        open
      });
      loadedHash = next.hash;
      install(next.addon);
      console.error(`Swapped in the ${kind.addon.name} built at ${artifact}`);
      return true;
    } catch (error) {
      console.error("The rebuilt addon did not load; the previous one keeps running:", error);
      return false;
    }
  }

  let timer: NodeJS.Timeout | undefined;
  const name = path.basename(artifact);
  const watcher = watch(path.dirname(artifact), (_event, changed) => {
    if (changed !== null && changed !== name) {
      return;
    }

    clearTimeout(timer);
    timer = setTimeout(check, QUIET_MS);
  });
  // A dev run ends when the IDE closes stdin, not when the watch is the last thing left
  watcher.unref();

  const addonWatch: AddonWatch = {
    check,
    close() {
      clearTimeout(timer);
      watcher.close();
    }
  };
  return addonWatch;
}
