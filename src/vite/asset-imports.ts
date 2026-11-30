// What an import of a file of the project's `assets/` is: the file's absolute path where the plugin runs, which an
// `icon`, `<Image src>` or `node:fs` takes as it is.

import path from "node:path";

import { ASSETS_DIRECTORY } from "#src/pipeline/host/host-contract.js";

/** What Vite compiles by itself, so an import of such a file keeps its meaning. */
const COMPILED_EXTENSIONS: ReadonlySet<string> = new Set([".ts", ".js", ".mjs", ".cjs", ".svelte", ".json", ".css"]);
/** What Vite's dev server appends to the id of an imported file that is no module. */
const IMPORT_QUERY = "?import";

/**
 * The module an import of an asset loads.
 *
 * @param options - The module's id, the project folder and whether a bundle is built, which finds the file beside
 *   itself; a run from source finds it in the project.
 * @returns The module's code, or nothing for what is not an asset or asks for something else (`?raw`).
 * @example
 *   assetModule({ id: "/work/todo/assets/run.svg", root: "/work/todo", isBuild: false });
 */
export function assetModule({ id, root, isBuild }: { id: string; root: string; isBuild: boolean }) {
  const file = id.endsWith(IMPORT_QUERY) ? id.slice(0, -IMPORT_QUERY.length) : id;
  const folder = `${root}/${ASSETS_DIRECTORY}/`;
  const isAsset = file.startsWith(folder) && !file.includes("?") && !COMPILED_EXTENSIONS.has(path.posix.extname(file));
  if (!isAsset) {
    return undefined;
  }

  if (!isBuild) {
    return `export default ${JSON.stringify(file)};`;
  }

  const beside = JSON.stringify(`${ASSETS_DIRECTORY}/${file.slice(folder.length)}`);
  return [
    'import path from "node:path";',
    'import { fileURLToPath } from "node:url";',
    `const file = path.join(path.dirname(fileURLToPath(import.meta.url)), ${beside});`,
    'export default file.replaceAll("\\\\", "/");'
  ].join("\n");
}
