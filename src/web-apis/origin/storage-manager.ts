// `navigator.storage`: how much the plugin's data takes, and a private folder of its own.

import { readdir, stat, statfs } from "node:fs/promises";
import { join } from "node:path";

import { FileSystemDirectoryHandle } from "#src/web-apis/files/handles.js";
import { dataFolder } from "#src/web-apis/runtime/environment/data-folder.js";

async function sizeOf(folder: string) {
  const entries = await readdir(folder, {
    recursive: true,
    withFileTypes: true
  });
  const sizes = await Promise.all(
    entries
      .filter(entry => entry.isFile())
      .map(async ({ parentPath, name }) => {
        // A file may go while it is being counted
        const status = await stat(join(parentPath, name)).catch(() => null);
        return status?.size ?? 0;
      })
  );
  return sizes.reduce((total, size) => total + size, 0);
}

/**
 * `navigator.storage`. The data stays until something deletes it, so `persist` and `persisted` are always true.
 *
 * @example
 *   const root = await storageManager.getDirectory();
 *   const file = await root.getFileHandle("state.json", { create: true });
 */
export const storageManager = {
  /** Bytes the plugin's data folder takes, and that plus the disk's free space. */
  async estimate() {
    const folder = dataFolder("");
    const [usage, { bavail, bsize }] = await Promise.all([sizeOf(folder), statfs(folder)]);
    return {
      usage,
      quota: usage + bavail * bsize
    };
  },
  /** The origin private file system: a folder under the plugin's data folder. */
  async getDirectory() {
    return new FileSystemDirectoryHandle(dataFolder("opfs"));
  },
  async persist() {
    return true;
  },
  async persisted() {
    return true;
  }
};
