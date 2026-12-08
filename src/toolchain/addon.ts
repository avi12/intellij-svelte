import { statSync } from "node:fs";

import type { z } from "zod";

import { ensureAddonBuild } from "#src/native-addon/building/build.js";
import { ADDON_CACHE_DIRECTORY, contentHash, loadHashedCopy, pruneCopies } from "#src/native-addon/load.js";
import { Addon } from "#src/native-addon/platform.js";

import { TOOLCHAIN_ADDON, type ToolchainExports } from "./exports.ts";

/** The build of the addon this process loaded, and the file's state when it did. */
interface LoadedAddon {
  stamp: string;
  hash: string;
  exports: ToolchainExports;
}

let loaded: LoadedAddon | undefined;

/**
 * The toolchain addon's current exports, built with `cargo` when missing or older than
 * its sources. A rebuild is loaded by the next call, from a
 * copy named by its hash, so cargo can write the library while a dev run holds the previous one.
 *
 * @returns The exports.
 * @throws {Error} When it is missing and cannot be built, saying what to install or run.
 * @example
 *   const text = toolchain().withPrelude(prelude, source);
 */
export function toolchain() {
  const file = ensureAddonBuild({ addon: Addon.TOOLCHAIN });
  const { mtimeMs, size } = statSync(file);
  const stamp = `${file}:${mtimeMs}:${size}`;
  if (loaded?.stamp === stamp) {
    return loaded.exports;
  }

  // A library that was only touched stays loaded: Node does not register the same copy twice
  if (loaded !== undefined && loaded.hash === contentHash(file)) {
    loaded.stamp = stamp;
    return loaded.exports;
  }

  const { addon, hash } = loadHashedCopy({
    file,
    kind: TOOLCHAIN_ADDON,
    cacheDir: ADDON_CACHE_DIRECTORY
  });
  pruneCopies({
    addon: Addon.TOOLCHAIN,
    cacheDir: ADDON_CACHE_DIRECTORY,
    keep: hash
  });
  loaded = {
    stamp,
    hash,
    exports: addon
  };
  return addon;
}

/**
 * Runs one step of the addon: the input crosses as JSON and the answer is checked on the way back.
 *
 * @returns The answer, typed by `schema`.
 * @throws {Error} What stops the build, in the step's own words.
 * @example
 *   const problems = runStep({ step: toolchain().catalogProblems, input, schema: z.array(z.string()) });
 */
export function runStep<Schema extends z.ZodType>({
  step,
  input,
  schema
}: {
  step: (input: string) => string;
  input: unknown;
  schema: Schema;
}) {
  const answer: unknown = JSON.parse(step(JSON.stringify(input)));
  return schema.parse(answer);
}
