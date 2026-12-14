import path from "node:path";

import { frameworkCalls, type PassContext } from "#migrate/core/bindings.js";
import type { Unit } from "#migrate/core/unit.js";
import { UNSUFFIXED } from "#migrate/table/schema.js";

/** The stem of a folder entrypoint's module: `<name>/index.ts`, `<name>/index.node.ts` */
const INDEX_STEM = "index";
const SVELTE_EXTENSION = ".svelte";

/** The suffixes the define calls of one module give, by the table's rows whose old form was unsuffixed */
function suffixesOf({ unit, context, packageName }: { unit: Unit; context: PassContext; packageName: string }) {
  const suffixes = new Set<string>();
  for (const { imported } of frameworkCalls({
    unit,
    packageName
  })) {
    const row = context.table.kinds.find(
      ({ oldSuffix, oldDefine, newDefine }) =>
        oldSuffix === UNSUFFIXED && (imported === oldDefine || imported === newDefine)
    );
    if (row?.newSuffix) {
      suffixes.add(row.newSuffix);
    }
  }
  return suffixes;
}

/** The modules an entry stands for: the file itself, or a folder's `index.*` modules */
function modulesOf({ from, isDirectory, units }: { from: string; isDirectory: boolean; units: readonly Unit[] }) {
  if (!isDirectory) {
    return units.filter(({ file }) => file === from);
  }

  return units.filter(({ file }) => path.dirname(file) === from && path.basename(file).startsWith(`${INDEX_STEM}.`));
}

/**
 * The new name of an entrypoint whose old form carried no kind suffix (`greet.ts`, `greet/index.ts`), read from the
 * define its module calls by the table's rows with `oldSuffix: ""`: `greet.command.ts`, `greet.command/index.ts`.
 * An entry whose define is unknown, or whose modules call defines of two kinds, is noted and stays
 * @example
 * const newName = unsuffixedEntry({ name: "greet.ts", from, isDirectory: false, units, context, packageName });
 * console.log(newName); // "greet.command.ts"
 */
export function unsuffixedEntry({
  entry,
  units,
  context,
  packageName
}: {
  entry: {
    name: string;
    from: string;
    isDirectory: boolean;
  };
  units: readonly Unit[];
  context: PassContext;
  packageName: string;
}) {
  const { name, from, isDirectory } = entry;
  const extension = isDirectory ? "" : path.extname(name);
  const stem = name.slice(0, name.length - extension.length);
  const hasUnsuffixedRows = context.table.kinds.some(({ oldSuffix }) => oldSuffix === UNSUFFIXED);
  const isUnsuffixedForm = stem.length > 0 && !stem.includes(".") && extension !== SVELTE_EXTENSION;
  if (!hasUnsuffixedRows || !isUnsuffixedForm) {
    return undefined;
  }

  const modules = modulesOf({
    from,
    isDirectory,
    units
  });
  if (modules.length === 0) {
    return undefined;
  }

  const suffixes = new Set(
    modules.flatMap(unit => [
      ...suffixesOf({
        unit,
        context,
        packageName
      })
    ])
  );
  const [suffix] = suffixes;
  if (suffixes.size === 1 && suffix !== undefined) {
    return `${stem}.${suffix}${extension}`;
  }

  context.report.addAt({
    file: modules[0]?.file ?? from,
    line: 1,
    what:
      suffixes.size === 0
        ? `${name} has no kind suffix and calls no define the table knows`
        : `${name} has no kind suffix and calls defines of several kinds (${[...suffixes].join(", ")})`,
    fix: `rename it to ${stem}.<kind>${extension} by hand`
  });
  return undefined;
}
