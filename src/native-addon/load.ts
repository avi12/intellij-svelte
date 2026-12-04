import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { parseAddonExports } from "./exports.ts";
import { Addon } from "./platform.ts";
import type { AddonDescription } from "./platform.ts";

/** Opens a native library and returns what it exports, which tests replace. */
export type OpenLibrary = (file: string) => unknown;

/** Where the hashed copies of the addons' builds are kept. */
export const ADDON_CACHE_DIRECTORY = path.join(tmpdir(), "intellij-svelte-addon");

/** The characters of a content hash a copy's name keeps. */
const HASH_LENGTH = 16;
const COPY_SUFFIX = ".node";

/** An addon and the check of what it exports, which names the file and the missing export when it fails. */
export interface AddonKind<Exports> {
  addon: AddonDescription;
  parse: (loaded: { exports: unknown; file: string }) => Exports;
}

/** The addon every plugin ships. */
export const RUNTIME_ADDON = {
  addon: Addon.RUNTIME,
  parse: parseAddonExports
};

function copyPrefix(addon: AddonDescription) {
  return `${addon.name}-`;
}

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
 * Loads an addon from a file, checking its exports.
 *
 * @returns The addon's exports.
 * @throws {Error} When the file is missing or not the addon, naming it.
 * @example
 *   const addon = loadAddonFile({ file, kind: RUNTIME_ADDON });
 */
export function loadAddonFile<Exports>({
  file,
  kind,
  open = openLibrary
}: {
  file: string;
  kind: AddonKind<Exports>;
  open?: OpenLibrary;
}) {
  if (!existsSync(file)) {
    throw new Error(
      `no ${kind.addon.name} at ${file}: rebuild the plugin, or build the addon with \`cargo build --release\``
    );
  }

  return kind.parse({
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

// Processes that run at once copy the same build: each writes its own file and renames it, so none loads half a copy
function writeCopy({ file, copy }: { file: string; copy: string }) {
  const partial = `${copy}.${process.pid}`;
  copyFileSync(file, partial);
  try {
    renameSync(partial, copy);
  } catch (error) {
    rmSync(partial, { force: true });

    if (!existsSync(copy)) {
      throw error;
    }
  }
}

/**
 * Loads a copy of an addon named by its content hash. Node never unloads a `.node` and Windows locks one while it is
 * loaded, so each build gets its own file: cargo is free to write the next one, and loading it again is a new module.
 *
 * @param options - The build, which addon it is, the folder that holds the copies and how a library opens.
 * @returns The addon's exports and the hash of the build they came from.
 * @throws {Error} When the copy is not the addon, naming the build.
 * @example
 *   const { addon, hash } = loadHashedCopy({ file: built, kind: RUNTIME_ADDON, cacheDir });
 */
export function loadHashedCopy<Exports>({
  file,
  kind,
  cacheDir,
  open = openLibrary
}: {
  file: string;
  kind: AddonKind<Exports>;
  cacheDir: string;
  open?: OpenLibrary;
}) {
  const hash = contentHash(file);
  const copy = path.join(cacheDir, `${copyPrefix(kind.addon)}${hash}${COPY_SUFFIX}`);
  if (!existsSync(copy)) {
    mkdirSync(cacheDir, { recursive: true });
    writeCopy({
      file,
      copy
    });
  }

  try {
    return {
      addon: loadAddonFile({
        file: copy,
        kind,
        open
      }),
      hash
    };
  } catch (error) {
    throw new Error(`the build at ${file} did not load`, { cause: error });
  }
}

/**
 * Removes the copies a previous run left of an addon, but `keep`; one a running process still holds is left where it is.
 *
 * @example
 *   pruneCopies({ addon: Addon.RUNTIME, cacheDir, keep: hash });
 */
export function pruneCopies({ addon, cacheDir, keep }: { addon: AddonDescription; cacheDir: string; keep: string }) {
  if (!existsSync(cacheDir)) {
    return;
  }

  const stale = readdirSync(cacheDir).filter(
    name => name.startsWith(copyPrefix(addon)) && name.endsWith(COPY_SUFFIX) && !name.includes(keep)
  );
  for (const name of stale) {
    try {
      rmSync(path.join(cacheDir, name), { force: true });
    } catch {
      // Loaded by a process that still runs (Windows locks it); the next run removes it
    }
  }
}
