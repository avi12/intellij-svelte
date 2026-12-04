import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

import { defineSymbols, GoTo } from "intellij-svelte/entrypoints";
import { readProjectInfo } from "intellij-svelte/ide";

import { headingsOf } from "./headings.structure.ts";

const NOTES_FOLDER = "notes";

/** The headings of every Markdown file in the project's `notes` folder; none for a project without one. */
export async function readHeadings() {
  const { basePath } = await readProjectInfo();
  if (basePath === null) {
    return [];
  }

  const folder = path.posix.join(basePath, NOTES_FOLDER);
  const names = await readdir(folder).catch(() => []);
  const perNote = await Promise.all(
    names
      .filter(name => name.endsWith(".md"))
      .map(async note => {
        const file = path.posix.join(folder, note);
        // The IDE counts offsets in a document, whose line breaks are one character
        const text = (await readFile(file, "utf8")).replaceAll("\r\n", "\n");
        return headingsOf(text).map(heading => ({
          ...heading,
          note,
          path: file
        }));
      })
  );
  return perNote.flat();
}

export const symbols = defineSymbols({
  async run() {
    const headings = await readHeadings();
    return headings.map(({ name, path, start, level, note }) => ({
      name,
      path,
      start,
      container: note,
      goTo: level === 1 ? GoTo.CLASS : GoTo.SYMBOL
    }));
  }
});
