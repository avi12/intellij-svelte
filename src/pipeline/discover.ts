import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

import type { Entrypoint } from "./kinds/definition.ts";
import { KINDS } from "./kinds/kinds.ts";

/**
 * What a file or folder name in the entrypoints folder is: `todo.toolwindow.svelte`,
 * `greet.action.ts`, `background.ts`, or a folder of the same name without the
 * extension that holds an index file.
 *
 * @param options - The name of the entry and whether it is a folder.
 * @returns The kind, the name of the entrypoint and its file; `null` for anything else.
 */
export function classify({ entryName, isDirectory }: { entryName: string; isDirectory: boolean }) {
  for (const { kind, pattern, indexFile } of KINDS) {
    const extension = path.extname(indexFile);
    const isNamedAsKind = isDirectory || entryName.endsWith(extension);
    const baseName = isDirectory ? entryName : entryName.slice(0, -extension.length);
    const name = isNamedAsKind ? pattern.exec(baseName)?.groups?.["name"] : undefined;
    if (name !== undefined) {
      return {
        kind,
        name,
        relativeFile: isDirectory ? path.join(entryName, indexFile) : entryName
      };
    }
  }

  return null;
}

/**
 * Lists the entrypoints of a project, in name order so the build is stable.
 *
 * @param directory - The entrypoints folder.
 * @returns One entry per recognised file or folder; anything else is left alone.
 */
export function discoverEntrypoints(directory: string) {
  const entrypoints: Entrypoint[] = [];
  // A plugin that is declarative alone (a theme, a language from data) has no entrypoints folder.
  if (!existsSync(directory)) {
    return entrypoints;
  }

  const entries = readdirSync(directory, { withFileTypes: true }).toSorted((left, right) =>
    left.name.localeCompare(right.name)
  );
  for (const entry of entries) {
    const classified = classify({
      entryName: entry.name,
      isDirectory: entry.isDirectory()
    });
    if (classified) {
      entrypoints.push({
        kind: classified.kind,
        name: classified.name,
        file: path.join(directory, classified.relativeFile)
      });
    }
  }

  return entrypoints;
}
