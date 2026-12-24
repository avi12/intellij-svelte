import path from "node:path";
import { fileURLToPath } from "node:url";

import { stylesheetCheckSchema } from "#src/native-addon/index.js";

import { inlineAssets, stylesheetAssets } from "./assets.ts";
import { buildAddon } from "./build-addon.ts";
import { fontProblem } from "./fonts/problems.ts";
import { importedStylesheet, stylesheetImports } from "./imports.ts";
import { THEME_FILE } from "./theme-file.ts";

/** The import the generated code of a stylesheet makes; the Vite plugin and the Node loader resolve it. */
export const STYLESHEETS_SPECIFIER = "intellij-svelte:stylesheets";

// The registry beside this file: `.ts` in the source tree, `.js` in the package.
const EXTENSION = path.extname(fileURLToPath(import.meta.url));
export const STYLESHEETS_FILE = fileURLToPath(new URL(`./registry${EXTENSION}`, import.meta.url));

/** The error for a stylesheet with declarations that would do nothing. */
class StylesheetError extends Error {
  override readonly name: string = "StylesheetError";
}

/** A dependency's stylesheet is not the plugin author's to fix. */
const DEPENDENCY_FOLDER = /[/\\]node_modules[/\\]/u;

/**
 * The module that registers a stylesheet when it loads, and what is wrong with the stylesheet: a selector, an
 * `@`-rule, a property or a value the host cannot use, each naming the file, the selector and the property.
 *
 * @param options - The file, the text of its stylesheet, whether it is a component's `<style>` (scoped to the
 *   component) or a `.css` file (global), and whether this is a development run, which reports a declaration it
 *   drops as a warning, so one of them does not hold back an update.
 * @returns The module's source, the warnings to show, and the scope class the component's instances must carry.
 * @throws {Error} In a build, when a declaration of the project's own stylesheet would be dropped (a property such
 *   as `flex-wrap`, or a value the host cannot read), naming each.
 * @example
 *   const { code, warnings } = stylesheetModule({ file: "shared.css", css: ".row { gap: 4px }" });
 */
export function stylesheetModule({
  file,
  css,
  isScoped = false,
  isDevelopment = false
}: {
  file: string;
  css: string;
  isScoped?: boolean;
  isDevelopment?: boolean;
}) {
  const name = path.relative(process.cwd(), file).replaceAll("\\", "/") || file;
  const addon = buildAddon();
  const root = process.cwd();
  const { imports, ownCss } = stylesheetImports({
    addon,
    file,
    css
  });
  // Every module of an import loads before this one's own statements, so one that follows a conditional import is written
  // in beside it: the order of the rules is the order of the imports
  const firstConditional = imports.findIndex(({ conditions }) => conditions.length > 0);
  const plain = firstConditional === -1 ? imports : imports.slice(0, firstConditional);
  const writtenIn = imports.slice(plain.length).map(imported => ({
    imported,
    ...importedStylesheet({
      addon,
      importer: file,
      imported,
      root
    })
  }));
  const { assets, missing } = stylesheetAssets({
    file,
    css: ownCss,
    root
  });
  const inlined = inlineAssets({
    css: ownCss,
    assets
  });
  const checked = stylesheetCheckSchema.parse(
    addon.checkStylesheet({
      file: name,
      css: inlined,
      isScoped
    })
  );
  const importedChecks = writtenIn.map(({ imported, css: importedCss }) =>
    stylesheetCheckSchema.parse(
      addon.checkStylesheet({
        file: `${name} (@import "${imported.specifier}")`,
        css: importedCss,
        isScoped: false
      })
    )
  );
  const { scope } = checked;
  const files = [...Object.values(assets), ...writtenIn.flatMap(found => found.files)];
  const warnings = [
    ...importedChecks.flatMap(found => found.warnings),
    ...checked.warnings,
    ...files.flatMap(found => fontProblem(found) ?? []).map(reason => `${name}: ${reason}`)
  ];
  const errors = [
    ...[...writtenIn.flatMap(found => found.missing), ...missing].map(reason => `${name}: ${reason}`),
    ...importedChecks.flatMap(found => found.errors),
    ...checked.errors
  ];
  const isAuthors = !DEPENDENCY_FOLDER.test(file) && !THEME_FILE.test(file);
  const isAuthorsToFix = errors.length > 0 && isAuthors;
  const dropped = isAuthorsToFix ? [...errors, "Remove or replace the declaration: it would do nothing."] : [];
  const isRefused = dropped.length > 0 && !isDevelopment;
  if (isRefused) {
    throw new StylesheetError(dropped.join("\n"));
  }

  // Under `dev` the registry reads the files itself, so an edit of one shows without the stylesheet compiling again
  const hasAssets = Object.keys(assets).length > 0;
  const registration = {
    file: name,
    css: isDevelopment ? ownCss : inlined,
    scope,
    ...(isDevelopment &&
      hasAssets && {
        assets
      })
  };

  const importedRegistrations = writtenIn.map(({ imported, css: importedCss }, index) => ({
    file: `${name}#${index}:${imported.specifier}`,
    css: importedCss,
    ...(isDevelopment && {
      imported: {
        ...imported,
        importer: file,
        root
      }
    })
  }));
  const registrations = [...importedRegistrations, registration].map(found => JSON.stringify(found));
  const calls = registrations.map(found => `registerStylesheet(${found});\n`);
  const importLines = plain.map(({ specifier }) => `import ${JSON.stringify(specifier)};\n`);
  return {
    scope,
    code: `${importLines.join("")}import { registerStylesheet } from ${JSON.stringify(STYLESHEETS_SPECIFIER)};\n${calls.join("")}`,
    warnings: [...warnings, ...(isAuthorsToFix ? dropped : errors)]
  };
}
