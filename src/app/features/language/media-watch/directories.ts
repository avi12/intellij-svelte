import { existsSync, watch } from "node:fs";
import { dirname } from "node:path";

/** What stops a directory's watch. */
export interface DirectoryHandle {
  close(): void;
}

/** What `watchDirectory` is given. */
export interface WatchDirectoryOptions {
  directory: string;
  /** Gets the changed entry's name, `undefined` when the system gives none. */
  onChange(name: string | undefined): void;
  /** Hears the watch fail, such as when the directory is removed under it. */
  onError(): void;
}

/**
 * Hears the entries of one directory change (made, written, renamed, removed) without keeping the process alive. One
 * watcher of the directory serves every file in it.
 *
 * @param options - The directory, what takes the changed entry's name (`undefined` when the system gives none), and what hears the watch fail.
 * @returns What stops it, or `undefined` when the system cannot watch the directory (it is tried again later).
 * @example
 *   const handle = watchDirectory({ directory: "C:/project/public", onChange: console.log, onError: () => {} });
 */
export function watchDirectory({ directory, onChange, onError }: WatchDirectoryOptions) {
  try {
    const watcher = watch(directory, { persistent: false }, (_event, name) => onChange(name ?? undefined));
    watcher.on("error", onError);
    return watcher;
  } catch {
    return undefined;
  }
}

/**
 * The directory to watch for a file: its own, or the nearest one above it that exists, so the file (or its whole
 * folder) appearing again is heard.
 *
 * @param file - The absolute path of a file that may not be there.
 * @returns The path of an existing directory.
 * @example
 *   nearestExistingDirectory("C:/project/public/new/logo.png"); // "C:/project/public" while new/ is missing
 */
export function nearestExistingDirectory(file: string) {
  let directory = dirname(file);
  while (!existsSync(directory)) {
    const parent = dirname(directory);
    if (parent === directory) {
      return directory;
    }

    directory = parent;
  }
  return directory;
}
