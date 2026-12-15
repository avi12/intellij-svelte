import { readFileSync, watch } from "node:fs";
import path from "node:path";

import { BUNDLE_FILE } from "#src/pipeline/host/host-contract.js";

/**
 * Calls `onMove` once `prepare` rewrites the development entry to start another copy of the framework than the one
 * this process runs (a linked checkout, or the npm release back): this process's paths, its stylesheet registry among
 * them, belong to the copy it started on, so only a new process runs the other one.
 *
 * @param options - The folder of the development entry, the module the entry names when it starts this copy, and
 *   what runs on a move.
 * @returns What stops watching.
 * @example
 *   const moves = watchFrameworkMove({ folder, runtimeModule, onMove: () => process.exit(0) });
 *   moves.close();
 */
export function watchFrameworkMove({
  folder,
  runtimeModule,
  onMove
}: {
  folder: string;
  runtimeModule: string;
  onMove: () => void;
}) {
  const bundle = path.join(folder, BUNDLE_FILE);
  return watch(folder, (_, file) => {
    if (file !== BUNDLE_FILE) {
      return;
    }

    let text = "";
    try {
      text = readFileSync(bundle, "utf8");
    } catch {
      // Being rewritten: the write that follows is seen too
      return;
    }

    const isMoved = text !== "" && !text.includes(JSON.stringify(runtimeModule));
    if (isMoved) {
      onMove();
    }
  });
}
