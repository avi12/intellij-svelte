import { existsSync, type FSWatcher, watch } from "node:fs";
import path from "node:path";

import { ASSETS_DIRECTORY, PUBLIC_DIRECTORY } from "#src/pipeline/host/host-contract.js";

// A development run reads `public/` and `assets/` from the project itself. The code that names a new file can swap
// before whatever writes the file is done, so a file that arrives, changes or goes is announced on its own.

const QUIET_MILLISECONDS = 100;

/**
 * Watches the project's `public` and `assets` folders, also one created while it watches, and names each file that was
 * added, changed or removed, once it has been quiet for a moment.
 *
 * @param options - The project folder, and what takes each file's name.
 * @returns `close`, which ends the watch.
 * @example
 *   const assets = watchAssets({ root: "/work/todo", onChange: redrawImages });
 */
export function watchAssets({ root, onChange }: { root: string; onChange: (fileName: string) => void }) {
  const folders: ReadonlySet<string> = new Set([PUBLIC_DIRECTORY, ASSETS_DIRECTORY]);
  const watchers = new Map<string, FSWatcher>();
  const pending = new Set<string>();
  let timer: NodeJS.Timeout | undefined;

  function note(fileName: string) {
    pending.add(path.basename(fileName));
    clearTimeout(timer);
    timer = setTimeout(() => {
      const names = [...pending];
      pending.clear();
      for (const name of names) {
        onChange(name);
      }
    }, QUIET_MILLISECONDS);
  }

  function follow(folder: string) {
    const directory = path.join(root, folder);
    const isNew = !watchers.has(folder) && existsSync(directory);
    if (!isNew) {
      return;
    }

    const watcher = watch(directory, { recursive: true }, (_event, file) => {
      if (file !== null) {
        note(file);
      }
    });
    // A folder deleted under its watcher: the root's watch finds it again
    watcher.on("error", () => {
      watcher.close();
      watchers.delete(folder);
    });
    watchers.set(folder, watcher);
  }

  const rootWatcher = watch(root, (_event, file) => {
    if (file !== null && folders.has(file)) {
      follow(file);
    }
  });
  for (const folder of folders) {
    follow(folder);
  }

  return {
    close() {
      clearTimeout(timer);
      rootWatcher.close();
      for (const watcher of watchers.values()) {
        watcher.close();
      }
    }
  };
}
