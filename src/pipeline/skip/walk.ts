import { readdirSync } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";

/** A file found by `walkFiles`, relative to the folder walked, with `/` as the separator. */
export interface WalkedFile {
  relative: string;
  absolute: string;
}

/**
 * Lists every file under a folder, sorted, or nothing when the folder holds more than `maxFiles`: a tree too big to
 * read cheaply is one the caller cannot vouch for. A symbolic link is not followed and counts as a file.
 *
 * @param options - The folder, the folder names left out at any depth, and the most files wanted.
 * @returns The files in path order, or `undefined` for too many; a missing folder holds none.
 * @example
 *   const files = walkFiles({ folder: "src", ignored: new Set(["node_modules"]), maxFiles: 5000 });
 */
export function walkFiles({
  folder,
  ignored,
  maxFiles
}: {
  folder: string;
  ignored: ReadonlySet<string>;
  maxFiles: number;
}) {
  const found: WalkedFile[] = [];
  const pending = [""];
  while (pending.length > 0) {
    const current = pending.pop() ?? "";
    const entries = readdirSync(path.join(folder, current), { withFileTypes: true });
    for (const entry of entries) {
      if (ignored.has(entry.name)) {
        continue;
      }

      const relative = current === "" ? entry.name : `${current}/${entry.name}`;
      if (entry.isDirectory()) {
        pending.push(relative);
        continue;
      }

      found.push({
        relative,
        absolute: path.join(folder, relative)
      });

      if (found.length > maxFiles) {
        return undefined;
      }
    }
  }

  return found.toSorted((first, second) => (first.relative < second.relative ? -1 : 1));
}

const STAT_BATCH = 256;

/**
 * What the stat of each file says of a change, its size and time of last write, asked of the file system in
 * parallel batches: a thousand sequential questions are felt on Windows.
 *
 * @param files - The files, whose absolute paths are asked.
 * @returns One `size:time` text for each file, in order; `missing` for a file that is gone.
 * @example
 *   const signatures = await statSignatures(files);
 */
export async function statSignatures(files: readonly WalkedFile[]) {
  const signatures: string[] = [];
  for (let start = 0; start < files.length; start += STAT_BATCH) {
    const batch = files.slice(start, start + STAT_BATCH);
    const found = await Promise.all(batch.map(file => stat(file.absolute).catch(() => undefined)));
    signatures.push(...found.map(entry => (entry === undefined ? "missing" : `${entry.size}:${entry.mtimeMs}`)));
  }

  return signatures;
}
