// `@import` in a stylesheet. A plain one becomes an import of the module of that file, which registers it once however
// many files import it. One under a layer, a condition or a media query, and any after it, is a sheet of its own: the
// same file may be imported under others elsewhere.

import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import { stylesheetImportsSchema } from "#src/native-addon/index.js";
import type { AddonExports } from "#src/native-addon/index.js";

import { inlineAssets, stylesheetAssets } from "./assets.ts";

const IMPORT_RULE = /@import\s/iu;
const RELATIVE = /^\.{0,2}\//u;

/** One `@import`: what it names, and the at-rules its rules sit in, the outermost first. */
export interface StylesheetImport {
  readonly specifier: string;
  readonly conditions: readonly string[];
}

/** What reads the `@import`s of a stylesheet. */
type ImportReader = Pick<AddonExports, "stylesheetImports">;

/**
 * The `@import`s of a stylesheet, in order, and its text without them.
 *
 * @param options - The addon, the file and its text.
 * @returns The imports; one that names a file beside the stylesheet starts with `./`, as a module's import must.
 */
export function stylesheetImports({ addon, file, css }: { addon: ImportReader; file: string; css: string }) {
  if (!addon.stylesheetImports) {
    if (IMPORT_RULE.test(css)) {
      throw new Error(`${file}: @import needs a newer build of the runtime addon: run cargo build --release.`);
    }

    return {
      ownCss: css,
      imports: []
    };
  }

  const { imports, css: ownCss } = stylesheetImportsSchema.parse(addon.stylesheetImports(css));
  return {
    ownCss,
    imports: imports.map(({ specifier, conditions }) => {
      const isBeside = !RELATIVE.test(specifier) && existsSync(path.join(path.dirname(file), specifier));
      return {
        specifier: isBeside ? `./${specifier}` : specifier,
        conditions
      };
    })
  };
}

function fileOf({ specifier, importer }: { specifier: string; importer: string }) {
  return RELATIVE.test(specifier)
    ? path.resolve(path.dirname(importer), specifier)
    : createRequire(importer).resolve(specifier);
}

/** What an `@import` stands for, as it is read. */
interface Collected {
  readonly css: string[];
  /** Every file it was read from. */
  readonly files: string[];
  /** What each `url()` in them fails to name. */
  readonly missing: string[];
}

function collect({
  addon,
  importer,
  imported,
  root,
  above,
  collected
}: {
  addon: ImportReader;
  importer: string;
  imported: StylesheetImport;
  root: string;
  above: readonly string[];
  collected: Collected;
}) {
  const { specifier, conditions } = imported;
  const file = fileOf({
    specifier,
    importer
  });
  if (!existsSync(file)) {
    throw new Error(`${importer}: @import "${specifier}" names no file: put one at ${file}, or fix the path.`);
  }

  // A file that imports itself, through others or not, is there already
  if (above.includes(file)) {
    return;
  }

  const { imports, ownCss } = stylesheetImports({
    addon,
    file,
    css: readFileSync(file, "utf8")
  });
  const { assets, missing } = stylesheetAssets({
    file,
    css: ownCss,
    root
  });
  collected.files.push(file, ...Object.values(assets));
  collected.missing.push(...missing);
  collected.css.push(...conditions.map(condition => `${condition} {`));
  for (const nested of imports) {
    collect({
      addon,
      importer: file,
      imported: nested,
      root,
      above: [...above, file],
      collected
    });
  }

  const own = inlineAssets({
    css: ownCss,
    assets
  });
  collected.css.push(own, ...conditions.map(() => "}"));
}

/**
 * The text an `@import` stands for: the file it names with its own imports and files written in, inside the at-rules
 * the import puts it in.
 *
 * @param options - The addon, the stylesheet with the import, the import and the project folder.
 * @returns The text, every file it was read from, and what each `url()` in them fails to name.
 * @throws {Error} When the file is not there, naming the stylesheet that imports it.
 */
export function importedStylesheet({
  addon,
  importer,
  imported,
  root
}: {
  addon: ImportReader;
  importer: string;
  imported: StylesheetImport;
  root: string;
}) {
  const collected: Collected = {
    css: [],
    files: [],
    missing: []
  };
  collect({
    addon,
    importer,
    imported,
    root,
    above: [],
    collected
  });
  const { css, files, missing } = collected;
  return {
    css: css.join("\n"),
    files,
    missing
  };
}
