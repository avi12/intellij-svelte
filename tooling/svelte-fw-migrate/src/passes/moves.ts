import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

import { nodeField, stringLiteral } from "#migrate/core/ast.js";
import type { PassContext } from "#migrate/core/bindings.js";
import type { Unit } from "#migrate/core/unit.js";
import { unsuffixedEntry } from "#migrate/passes/unsuffixed.js";

/** One entrypoint file or folder that takes its kind's new suffix */
export interface Move {
  readonly from: string;
  readonly to: string;
  readonly isDirectory: boolean;
}

/** Nodes whose `source` field is a module specifier */
const SPECIFIER_NODES = new Set([
  "ImportDeclaration",
  "ExportNamedDeclaration",
  "ExportAllDeclaration",
  "ImportExpression"
]);

const RELATIVE_PREFIX = ".";
const CURRENT_FOLDER = "./";
const PARENT_FOLDER = "../";

/** The new name of an entry whose name carries an old suffix after its stem, else undefined */
function renamedEntry({ name, isDirectory, context }: { name: string; isDirectory: boolean; context: PassContext }) {
  const segments = name.split(".");
  const suffixEnd = isDirectory ? segments.length : segments.length - 1;
  for (let i = 1; i < suffixEnd; i++) {
    const row = context.table.kinds.find(({ oldSuffix, newSuffix }) => oldSuffix === segments[i] && newSuffix);
    if (row?.newSuffix) {
      return segments.with(i, row.newSuffix).join(".");
    }
  }
  return undefined;
}

/**
 * Pass 2: the entrypoint files and folders whose suffix the table renames (`greet.action.ts` -> `greet.command.ts`),
 * or that had none and take the one their define gives (`greet.ts` -> `greet.command.ts`), with their siblings of
 * the same stem (`greet.action.test.ts`)
 * @example
 * const moves = planMoves({ entrypointsDirectory: "/app/entrypoints", units, context, packageName: "vscode-svelte" });
 * console.log(moves);
 */
export function planMoves({
  entrypointsDirectory,
  units,
  context,
  packageName
}: {
  entrypointsDirectory: string;
  units: readonly Unit[];
  context: PassContext;
  packageName: string;
}) {
  if (!existsSync(entrypointsDirectory)) {
    return [];
  }

  const moves: Move[] = [];
  for (const entry of readdirSync(entrypointsDirectory, { withFileTypes: true })) {
    const from = path.join(entrypointsDirectory, entry.name);
    const newName =
      renamedEntry({
        name: entry.name,
        isDirectory: entry.isDirectory(),
        context
      }) ??
      unsuffixedEntry({
        entry: {
          name: entry.name,
          from,
          isDirectory: entry.isDirectory()
        },
        units,
        context,
        packageName
      });
    if (!newName) {
      continue;
    }

    const to = path.join(entrypointsDirectory, newName);
    if (existsSync(to)) {
      context.report.addAt({
        file: from,
        line: 1,
        what: `cannot move to ${newName}: it exists`,
        fix: "merge the two by hand, then run again"
      });
      continue;
    }

    moves.push({
      from,
      to,
      isDirectory: entry.isDirectory()
    });
  }
  return moves;
}

/** A path without its extension */
function stem(file: string) {
  return file.slice(0, file.length - path.extname(file).length);
}

/**
 * Where a file or folder is after the moves
 * @example
 * const moved = movedPath({ file: "/app/entrypoints/greet.action.ts", moves });
 * console.log(moved); // "/app/entrypoints/greet.command.ts"
 */
export function movedPath({ file, moves }: { file: string; moves: readonly Move[] }) {
  for (const { from, to, isDirectory } of moves) {
    const isMovedPath = file === from || file.startsWith(from + path.sep);
    if (isMovedPath) {
      return to + file.slice(from.length);
    }

    const fromStem = stem(from);
    const isSameModule = !isDirectory && (file === fromStem || stem(file) === fromStem);
    if (isSameModule) {
      return stem(to) + file.slice(fromStem.length);
    }
  }
  return file;
}

/** A relative specifier from one folder to a path, with forward slashes and a leading `./` */
function relativeSpecifier({ fromDirectory, target }: { fromDirectory: string; target: string }) {
  const relative = path.relative(fromDirectory, target).replaceAll("\\", "/");
  return relative.startsWith(PARENT_FOLDER) ? relative : CURRENT_FOLDER + relative;
}

/**
 * Rewrites the relative module specifiers of a unit that point at a moved file or folder
 * @example
 * rewriteMovedSpecifiers({ unit, moves });
 * console.log(unit.magic.toString());
 */
export function rewriteMovedSpecifiers({ unit, moves }: { unit: Unit; moves: readonly Move[] }) {
  if (moves.length === 0) {
    return;
  }

  const directory = path.dirname(unit.file);
  const newDirectory = path.dirname(
    movedPath({
      file: unit.file,
      moves
    })
  );
  for (const node of unit.scan.nodes) {
    const source = SPECIFIER_NODES.has(node.type)
      ? nodeField({
          node,
          field: "source"
        })
      : undefined;
    const specifier = stringLiteral(source);
    const isNotRelative = !source || !specifier?.startsWith(RELATIVE_PREFIX);
    if (isNotRelative || specifier === undefined) {
      continue;
    }

    const target = path.resolve(directory, specifier);
    const newTarget = movedPath({
      file: target,
      moves
    });
    if (newTarget === target) {
      continue;
    }

    const quote = unit.text.charAt(source.start);
    const rewritten = relativeSpecifier({
      fromDirectory: newDirectory,
      target: newTarget
    });
    unit.magic.overwrite(source.start, source.end, `${quote}${rewritten}${quote}`);
  }
}
