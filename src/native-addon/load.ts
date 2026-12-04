import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";

import { parseAddonExports } from "./exports.ts";
import { ADDON_PACKAGE } from "./platform.ts";

/** Opens a native library and returns what it exports, which tests replace. */
export type OpenLibrary = (file: string) => unknown;

/** The characters of a content hash a copy's name keeps. */
const HASH_LENGTH = 16;
const COPY_PREFIX = `${ADDON_PACKAGE}-`;
const COPY_SUFFIX = ".node";

/**
 * Opens a native library with `process.dlopen`, as `require` would.
 *
 * @returns Its exports.
 * @example
 *   const exports = openLibrary("/plugin/app/native/runtime-addon.win32-x64.node");
 */
export function openLibrary(file: string) {
  const module = {
    exports: {}
  };
  process.dlopen(module, file);
  return module.exports;
}

/**
 * Loads the addon from a file, checking its exports.
 *
 * @returns The addon's exports.
 * @throws {Error} When the file is missing or not the addon, naming it.
 * @example
 *   const addon = loadAddonFile({ file });
 */
export function loadAddonFile({ file, open = openLibrary }: { file: string; open?: OpenLibrary }) {
  if (!existsSync(file)) {
    throw new Error(
      `no runtime addon at ${file}: rebuild the plugin, or build the addon with \`cargo build --release\``
    );
  }

  return parseAddonExports({
    exports: open(file),
    file
  });
}

/**
 * The content hash of a file, as a copy's name carries it.
 *
 * @example
 *   const isChanged = contentHash(file) !== loaded.hash;
 */
export function contentHash(file: string) {
  return createHash("sha256").update(readFileSync(file)).digest("hex").slice(0, HASH_LENGTH);
}

/**
 * Loads a copy of the addon named by its content hash. Node never unloads a `.node` and Windows locks one while it is
 * loaded, so each build gets its own file: cargo is free to write the next one, and loading it again is a new module.
 *
 * @param options - The build, the folder that holds the copies and how a library opens.
 * @returns The addon's exports and the hash of the build they came from.
 * @throws {Error} When the copy is not the addon, naming the build.
 * @example
 *   const { addon, hash } = loadHashedCopy({ file: built, cacheDir });
 */
export function loadHashedCopy({
  file,
  cacheDir,
  open = openLibrary
}: {
  file: string;
  cacheDir: string;
  open?: OpenLibrary;
}) {
  const hash = contentHash(file);
  const copy = path.join(cacheDir, `${COPY_PREFIX}${hash}${COPY_SUFFIX}`);
  if (!existsSync(copy)) {
    mkdirSync(cacheDir, { recursive: true });
    copyFileSync(file, copy);
  }

  try {
    return {
      addon: loadAddonFile({
        file: copy,
        open
      }),
      hash
    };
  } catch (error) {
    throw new Error(`the build at ${file} did not load`, { cause: error });
  }
}

/**
 * Removes the copies a previous run left, but `keep`; one a running process still holds is left where it is.
 *
 * @example
 *   pruneCopies({ cacheDir, keep: hash });
 */
export function pruneCopies({ cacheDir, keep }: { cacheDir: string; keep: string }) {
  if (!existsSync(cacheDir)) {
    return;
  }

  const stale = readdirSync(cacheDir).filter(
    name => name.startsWith(COPY_PREFIX) && name.endsWith(COPY_SUFFIX) && !name.includes(keep)
  );
  for (const name of stale) {
    try {
      rmSync(path.join(cacheDir, name), { force: true });
    } catch {
      // Loaded by a process that still runs (Windows locks it); the next run removes it
    }
  }
}
