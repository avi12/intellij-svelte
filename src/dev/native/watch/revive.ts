import { existsSync, rmSync, watch } from "node:fs";

/**
 * Ends this process, successfully, at the first change under one of `folders`: the host of a development run waits on
 * it after the app's process ended on its own, and starts the app again, so the next edit is the one that counts.
 *
 * @param options - The folders to watch, and the names of folders below them whose changes are not an edit.
 * @example
 *   waitForEdit({ folders: [root], ignored: ["node_modules", ".intellij-svelte"] });
 */
export function waitForEdit({
  folders,
  ignored,
  moved
}: {
  folders: readonly string[];
  ignored: readonly string[];
  moved?: string;
}) {
  // The app ended to run on another copy of the framework: no edit to wait for
  if (moved !== undefined && existsSync(moved)) {
    rmSync(moved, {
      force: true
    });
    process.exit(0);
  }

  const skipped = new Set(ignored);
  for (const folder of folders) {
    watch(folder, { recursive: true }, (_, file) => {
      const isEdit = file !== null && !file.split(/[\\/]/u).some(part => skipped.has(part));
      if (isEdit) {
        process.exit(0);
      }
    });
  }

  // The host closes the pipe as it stops
  process.stdin.on("end", () => process.exit(1)).resume();
}
