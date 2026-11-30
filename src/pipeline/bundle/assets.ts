import { cpSync, existsSync } from "node:fs";
import path from "node:path";

import { ASSETS_DIRECTORY } from "#src/pipeline/host/host-contract.js";

/**
 * Copies the project's `assets` folder next to the bundle, where `assetPath` finds it at run time.
 *
 * @param options - The project folder and the folder the bundle is written to.
 * @returns Whether there was an assets folder to copy.
 */
export function copyAssets({ root, outDir }: { root: string; outDir: string }) {
  const source = path.join(root, ASSETS_DIRECTORY);
  if (!existsSync(source)) {
    return false;
  }

  cpSync(source, path.join(outDir, ASSETS_DIRECTORY), { recursive: true });
  return true;
}
