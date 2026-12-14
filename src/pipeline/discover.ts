import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

import { renamedSuffix } from "#src/migrations/table.js";
import { warnRename } from "#src/migrations/warn.js";

import type { Entrypoint } from "./kinds/definition.ts";
import { KINDS } from "./kinds/kinds.ts";

function classifyName({ entryName, isDirectory }: { entryName: string; isDirectory: boolean }) {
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

// The name an entry with an old suffix has now, by the table of renamed suffixes
function renamedEntry({ entryName, isDirectory }: { entryName: string; isDirectory: boolean }) {
  const extension = isDirectory ? "" : path.extname(entryName);
  const base = entryName.slice(0, entryName.length - extension.length);
  const dot = base.indexOf(".");
  const suffix = dot === -1 ? undefined : renamedSuffix(base.slice(dot + 1));
  return suffix === undefined ? undefined : `${base.slice(0, dot)}.${suffix}${extension}`;
}

/**
 * What a file or folder name in the entrypoints folder is: `todo.panel.svelte`,
 * `greet.command.ts`, `background.ts`, or a folder of the same name without the
 * extension that holds an index file. A name with a suffix of before the rename (`action`, now `command`) is read as the
 * new one, and says it in `renamedTo`.
 *
 * @example
 * classify({ entryName: "greet.command.ts", isDirectory: false }); // { kind: "action", name: "greet", relativeFile: "greet.command.ts" }
 * @param options - The name of the entry and whether it is a folder.
 * @returns The kind, the name of the entrypoint and its file; `null` for anything else.
 */
export function classify({ entryName, isDirectory }: { entryName: string; isDirectory: boolean }) {
  const found = classifyName({
    entryName,
    isDirectory
  });
  const renamed =
    found === null
      ? renamedEntry({
          entryName,
          isDirectory
        })
      : undefined;
  if (renamed === undefined) {
    return found;
  }

  // An old suffix is read for one minor version, as the new one: the file keeps its name and says what it is now
  const asRenamed = classifyName({
    entryName: renamed,
    isDirectory
  });
  return (
    asRenamed && {
      ...asRenamed,
      relativeFile: isDirectory ? path.join(entryName, path.basename(asRenamed.relativeFile)) : entryName,
      renamedTo: renamed
    }
  );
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
    if (classified !== null && "renamedTo" in classified) {
      warnRename({
        file: path.join(directory, entry.name),
        to: classified.renamedTo
      });
    }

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
