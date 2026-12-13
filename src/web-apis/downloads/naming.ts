import { open, rename, rm } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";

import { filenameSegments } from "./filename-rules.ts";

/** The folder downloads go to. */
export function downloadsFolder() {
  return path.join(homedir(), "Downloads");
}

/** The absolute path a `filename` option means; one that leaves the Downloads folder throws, as in Chrome. */
export function resolveFilename(filename: string) {
  const parts = filenameSegments(filename);
  if (parts === undefined) {
    throw new TypeError(
      `download: "filename" must be a relative path inside the Downloads folder, without "..", a trailing dot or ` +
        `space, any of <>:"|?* or a Windows device name such as con or nul (got ${JSON.stringify(filename)}); use ` +
        `saveAs to let the user pick another place`
    );
  }

  return path.join(downloadsFolder(), ...parts);
}

/** Creates an empty file at the first free numbered name, so two downloads never take the same one. */
async function reserve(target: string) {
  const { dir, name, ext } = path.parse(target);
  for (let iCopy = 0; ; iCopy++) {
    const candidate = iCopy === 0 ? target : path.join(dir, `${name} (${iCopy})${ext}`);
    try {
      const handle = await open(candidate, "wx");
      await handle.close();
      return candidate;
    } catch (error) {
      const isTaken = error instanceof Error && "code" in error && error.code === "EEXIST";
      if (!isTaken) {
        throw error;
      }
    }
  }
}

/** Moves a finished partial file to its place; `isUniquified` numbers the name instead of replacing a file. */
export async function placeFile({
  partial,
  target,
  isUniquified
}: {
  partial: string;
  target: string;
  isUniquified: boolean;
}) {
  const destination = isUniquified ? await reserve(target) : target;
  try {
    await rename(partial, destination);
  } catch (error) {
    if (isUniquified) {
      await rm(destination, { force: true });
    }

    throw error;
  }

  return destination;
}
