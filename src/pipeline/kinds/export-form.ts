import path from "node:path";

import { MIGRATIONS } from "#src/migrations/table.js";
import { warnRename } from "#src/migrations/warn.js";

const SVELTE_EXTENSION = ".svelte";

/**
 * The export an entrypoint's options are written as: `export default defineX()` in a `.ts` file, and
 * `export const entrypoint = defineX()` in the module script of a `.svelte` file, whose default is the component.
 *
 * @example
 * currentExport("/p/entrypoints/todo.panel.svelte"); // "entrypoint"
 * @param file - The entrypoint's file.
 * @returns The export's name.
 */
function currentExport(file: string) {
  return path.extname(file) === SVELTE_EXTENSION ? MIGRATIONS.exportForm.svelte : MIGRATIONS.exportForm.ts;
}

/**
 * The export a file's options are under: the current form, or the kind's old named export (read for one minor
 * version, with a warning naming the file and the new form).
 *
 * @example
 * writtenExport({ file, names: new Set(["action"]), oldExport: "action" }); // "action", warning "rename export const action to export default"
 * @param options - The file, the names it exports and the kind's old export.
 * @returns The name to read and import.
 */
export function writtenExport({
  file,
  names,
  oldExport
}: {
  file: string;
  names: ReadonlySet<string>;
  oldExport: string;
}) {
  const current = currentExport(file);
  const isOldForm = !names.has(current) && names.has(oldExport);
  if (!isOldForm) {
    return current;
  }

  warnRename({
    file,
    from: `export const ${oldExport}`,
    to: current === MIGRATIONS.exportForm.ts ? "export default" : `export const ${current}`
  });
  return oldExport;
}
