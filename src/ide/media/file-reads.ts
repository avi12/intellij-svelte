import { AsyncLocalStorage } from "node:async_hooks";
import { statSync } from "node:fs";

/** What `fileStamp` says of a file that is not there. */
export const MISSING_STAMP = "missing";

/**
 * What tells one state of a file from another: its modified time and size, the same two facts the video thumbnail
 * cache keys a file by (`native/crates/video-frames/src/cache.rs`), so a file the cache sees as new is one this sees
 * as changed.
 *
 * @param path - The absolute path of the file.
 * @returns A string that differs whenever the file's modified time or size does; `MISSING_STAMP` for a missing file.
 * @example
 *   const before = fileStamp("C:/project/public/logo.png");
 *   const isChanged = fileStamp("C:/project/public/logo.png") !== before;
 */
export function fileStamp(path: string) {
  try {
    const { mtimeMs, size } = statSync(path);
    return `${mtimeMs}:${size}`;
  } catch {
    return MISSING_STAMP;
  }
}

declare global {
  /**
   * The files the running provider read, followed through its awaits. On the global object for the reason the IDE link
   * is (`connection.ts`): the copy of this module that runs the providers need not be the one a provider's call
   * reaches.
   */
  var intellijSvelteFileReads: AsyncLocalStorage<Map<string, string>> | undefined;
}

const reads = (globalThis.intellijSvelteFileReads ??= new AsyncLocalStorage());

/**
 * Whether the running code answers for a provider, after its awaits too: the IDE asks while the user types and does not
 * wait long, so what can wait should not.
 *
 * @example
 *   const timeoutMs = isProviderRunning() ? 0 : 60_000;
 */
export function isProviderRunning() {
  return reads.getStore() !== undefined;
}

/**
 * Says the running provider's answer depends on a file, before it is read: a picture, a video, a cursor. Whoever
 * collects the reads (the provider runner) watches the file and asks the provider again when it changes; called
 * outside a provider, it does nothing.
 *
 * @param path - The absolute path of the file about to be read.
 * @example
 *   noteFileRead(file);
 *   const bytes = readFileSync(file);
 */
export function noteFileRead(path: string) {
  const files = reads.getStore();
  if (files === undefined || files.has(path)) {
    return;
  }

  files.set(path, fileStamp(path));
}

/**
 * Runs `run` and names every file it noted with `noteFileRead` (also after its awaits), each with the stamp it had
 * before it was read.
 *
 * @param run - The provider's call.
 * @returns What `run` returned, and the files with their stamps.
 * @example
 *   const { result, files } = collectFileReads(() => provider.run(document));
 */
export function collectFileReads<Result>(run: () => Result) {
  const files = new Map<string, string>();
  const result = reads.run(files, run);
  return {
    result,
    files
  };
}
