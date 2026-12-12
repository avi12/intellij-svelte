import path from "node:path";
import { fileURLToPath } from "node:url";

import { z } from "zod";

import { runStep, toolchain } from "./addon.ts";

const FRAMEWORK_ROOT = fileURLToPath(new URL("../../", import.meta.url));

/**
 * The hash of everything `prepare` reads, so an equal hash means the same host project would be written: the
 * command line, the plugin's own files by content, the folders it declared besides, the lock files above it, the IDE,
 * the toolchain's environment, and the framework (its sources, build, host and addons) by size and time of write. It
 * is none when an input is too big to read cheaply, which means the project cannot be vouched for.
 *
 * @param options - The plugin folder, the command and its flags as given, the IDE's folder and build, and the extra
 *   folders an earlier prepare reported.
 * @returns The hash, or `undefined` for no skipping.
 * @example
 *   const key = computePrepareKey({ root, flags: { command: "prepare", dev: true }, ide: undefined, watched: [] });
 */
export function computePrepareKey({
  root,
  flags,
  ide,
  watched,
  frameworkRoot = FRAMEWORK_ROOT
}: {
  root: string;
  flags: Readonly<Record<string, unknown>>;
  ide:
    | {
        home: string;
        build: string;
      }
    | undefined;
  watched: readonly string[];
  /** The framework folder to fingerprint; a test names a fixture, so edits of the real one never change its key. */
  frameworkRoot?: string | undefined;
}) {
  const key = runStep({
    step: toolchain().prepareKey,
    input: {
      root: path.resolve(root),
      flags,
      ide,
      watched,
      runtime: `${process.version} ${process.platform} ${process.arch}`,
      frameworkRoot
    },
    schema: z.string().nullable()
  });
  return key ?? undefined;
}
