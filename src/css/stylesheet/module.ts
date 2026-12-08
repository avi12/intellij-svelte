import path from "node:path";
import { fileURLToPath } from "node:url";

import { stylesheetCheckSchema } from "#src/native-addon/index.js";

import { buildAddon } from "./build-addon.ts";
import { THEME_FILE } from "./theme-file.ts";

/** The import the generated code of a stylesheet makes; the Vite plugin and the Node loader resolve it. */
export const STYLESHEETS_SPECIFIER = "intellij-svelte:stylesheets";

// The registry beside this file: `.ts` in the source tree, `.js` in the package.
const EXTENSION = path.extname(fileURLToPath(import.meta.url));
export const STYLESHEETS_FILE = fileURLToPath(new URL(`./registry${EXTENSION}`, import.meta.url));

// `@import "./shared.css"` (or `url()`) becomes an import of that module, which registers the file once however many
// files import it, and before this file's own rules, as `@import` must come first.
const IMPORT_RULE = /@import\s+(?:url\(\s*)?["']?([^"')\s;]+)["']?\s*\)?[^;]*;/giu;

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
 * @param options - The file, the text of its stylesheet, and whether it is a component's `<style>` (scoped to the
 *   component) or a `.css` file (global).
 * @returns The module's source, the warnings to show, and the scope class the component's instances must carry.
 * @throws {Error} When a declaration of the project's own stylesheet would be dropped (a property such as
 *   `flex-wrap`, or a value the host cannot read), naming each.
 * @example
 *   const { code, warnings } = stylesheetModule({ file: "shared.css", css: ".row { gap: 4px }" });
 */
export function stylesheetModule({ file, css, isScoped = false }: { file: string; css: string; isScoped?: boolean }) {
  const name = path.relative(process.cwd(), file).replaceAll("\\", "/") || file;
  const imports = [...css.matchAll(IMPORT_RULE)].map(([, specifier = ""]) => specifier);
  const ownCss = css.replaceAll(IMPORT_RULE, "");
  const { scope, warnings, errors } = stylesheetCheckSchema.parse(
    buildAddon().checkStylesheet({
      file: name,
      css: ownCss,
      isScoped
    })
  );
  const isAuthors = !DEPENDENCY_FOLDER.test(file) && !THEME_FILE.test(file);
  const isRefused = errors.length > 0 && isAuthors;
  if (isRefused) {
    const named = [...errors, "Remove or replace the declaration: it would do nothing."];
    throw new StylesheetError(named.join("\n"));
  }

  return {
    scope,
    code: `${imports.map(specifier => `import ${JSON.stringify(specifier)};\n`).join("")}import { registerStylesheet } from ${JSON.stringify(STYLESHEETS_SPECIFIER)};\nregisterStylesheet({ file: ${JSON.stringify(name)}, css: ${JSON.stringify(ownCss)}, scope: ${JSON.stringify(scope)} });\n`,
    warnings: [...warnings, ...errors]
  };
}
