import { readdir } from "node:fs/promises";
import { dirname, extname, resolve } from "node:path";

import { CURSOR_EXTENSIONS, loadCursorFile } from "#src/css/previews/cursor/files/load.js";
import { openDeclaration } from "#src/css/previews/syntax/declarations.js";
import type { CompletionItem } from "#src/protocol/areas/language/completion/completion.js";

const CURSOR_PROPERTY = "cursor";
const URL_PATH = /\burl\(\s*(?<quote>["']?)(?<typed>[^"')\s]*)$/iu;
const AFTER = /^[^"')\s/]*/u;
const CURSOR_EXTENSION_SET = new Set<string>(CURSOR_EXTENSIONS);
const MAX_PICTURES = 40;
const DETAIL_SIZE = " × ";

/**
 * The files to offer inside `url()` of a `cursor`: the cursor pictures and folders next to the typed path, each file with
 * its picture as the row's icon and its size and hotspot as the grey text. Undefined when the caret is not in one.
 *
 * @example
 *   const rows = await cursorUrlCompletion({ text: ".a { cursor: url(./|", path: "C:/p/a.css", offset: 20 });
 * @param options.text - The whole file.
 * @param options.path - The file's absolute path; the typed path is read relative to it.
 * @param options.offset - The caret.
 * @returns Rows for `defineCompletion`, or undefined.
 */
export async function cursorUrlCompletion({ text, path, offset }: { text: string; path: string; offset: number }) {
  const before = text.slice(0, offset);
  const declaration = openDeclaration({
    text: before,
    path
  });
  const typed =
    declaration?.property === CURSOR_PROPERTY
      ? URL_PATH.exec(before.slice(declaration.valueFrom))?.groups?.["typed"]
      : undefined;
  if (typed === undefined) {
    return undefined;
  }

  const folderLength = typed.lastIndexOf("/") + 1;
  const folder = resolve(dirname(path), typed.slice(0, folderLength) || ".");
  const entries = await readdir(folder, { withFileTypes: true }).catch(() => []);
  const range = {
    replaceStart: offset - (typed.length - folderLength),
    replaceEnd: offset + (AFTER.exec(text.slice(offset))?.[0].length ?? 0)
  };
  const files = entries.filter(entry => entry.isFile() && CURSOR_EXTENSION_SET.has(extname(entry.name).toLowerCase()));
  const folders = entries.filter(
    entry => entry.isDirectory() && !entry.name.startsWith(".") && entry.name !== "node_modules"
  );
  const fileRows = await Promise.all(
    files.slice(0, MAX_PICTURES).map(async entry => {
      const file = await loadCursorFile(resolve(folder, entry.name));
      const detail = [
        file?.size === undefined ? undefined : `${file.size.width}${DETAIL_SIZE}${file.size.height}`,
        file?.hotspot === undefined ? undefined : `hotspot ${file.hotspot.x}, ${file.hotspot.y}`
      ]
        .filter(part => part !== undefined)
        .join(" · ");
      return {
        label: entry.name,
        ...(detail === "" ? {} : { detail }),
        ...(file === undefined ? {} : { image: file.image }),
        ...range
      };
    })
  );
  const rows: CompletionItem[] = [
    ...folders.map(entry => ({
      label: `${entry.name}/`,
      insertText: `${entry.name}/`,
      ...range
    })),
    ...fileRows
  ];
  return rows;
}
