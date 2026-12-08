import { existsSync, type FSWatcher, readdirSync, watch } from "node:fs";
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
    if (!existsSync(directory)) {
      return;
    }

    const watcher = watch(directory, { recursive: true }, (_event, file) => {
      if (file !== null) {
        note(file);
      }
    });
    // A folder deleted under its watcher: the root's watch finds it again
    watcher.on("error", () => watcher.close());
    watchers.set(folder, watcher);
  }

  /**
   * The folder arrived, went or was swapped for another: a watch of the one before says nothing of this one, and what
   * was written ahead of the new watch is named from the disk.
   */
  function followAnew(folder: string) {
    watchers.get(folder)?.close();
    watchers.delete(folder);
    follow(folder);

    if (watchers.has(folder)) {
      const files = readdirSync(path.join(root, folder), {
        recursive: true,
        encoding: "utf8"
      });
      for (const file of files) {
        note(file);
      }
    }
  }

  const rootWatcher = watch(root, (event, file) => {
    // A `change` of the folder is only its content, which its own watch names
    const isFolderReplaced = event === "rename" && file !== null && folders.has(file);
    if (isFolderReplaced) {
      followAnew(file);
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
