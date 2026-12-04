import { cpSync, existsSync } from "node:fs";
import path from "node:path";

import { ASSETS_DIRECTORY, PUBLIC_DIRECTORY } from "#src/pipeline/host/host-contract.js";

/** The folders whose files the built plugin reads beside its bundle. */
const SHIPPED_FOLDERS = [PUBLIC_DIRECTORY, ASSETS_DIRECTORY];

/**
 * Copies the project's `public` and `assets` folders next to the bundle, where `runtime.getURL` and an import of an
 * asset find them at run time.
 *
 * @param options - The project folder and the folder the bundle is written to.
 * @returns The folders there were to copy.
 * @example
 *   copyProjectFiles({ root: "/work/todo", outDir: "/work/todo/.intellij-svelte/host/app" });
 */
export function copyProjectFiles({ root, outDir }: { root: string; outDir: string }) {
  const present = SHIPPED_FOLDERS.filter(folder => existsSync(path.join(root, folder)));
  for (const folder of present) {
    cpSync(path.join(root, folder), path.join(outDir, folder), { recursive: true });
  }

  return present;
}
