import path from "node:path";
import { fileURLToPath } from "node:url";

import { declarationWarning } from "#src/css/catalog.js";

import { parseStylesheet } from "./parse.ts";
import { scopeClassOf } from "./scope.ts";

/** The import the generated code of a stylesheet makes; the Vite plugin and the Node loader resolve it. */
export const STYLESHEETS_SPECIFIER = "intellij-svelte:stylesheets";

// The registry beside this file: `.ts` in the source tree, `.js` in the package.
const EXTENSION = path.extname(fileURLToPath(import.meta.url));
export const STYLESHEETS_FILE = fileURLToPath(new URL(`./registry${EXTENSION}`, import.meta.url));

// `@import "./shared.css"` (or `url()`) becomes an import of that module, which registers the file once however many
// files import it, and before this file's own rules, as `@import` must come first.
const IMPORT_RULE = /@import\s+(?:url\(\s*)?["']?([^"')\s;]+)["']?\s*\)?[^;]*;/giu;

/**
 * The module that registers a stylesheet when it loads, and what is wrong with the stylesheet: a selector, an
 * `@`-rule, a property or a value the host cannot use, each naming the file, the selector and the property.
 *
 * @param options - The file, the text of its stylesheet, and whether it is a component's `<style>` (scoped to the
 *   component) or a `.css` file (global).
 * @returns The module's source, the warnings to show, and the scope class the component's instances must carry.
 */
export function stylesheetModule({ file, css, isScoped = false }: { file: string; css: string; isScoped?: boolean }) {
  const name = path.relative(process.cwd(), file).replaceAll("\\", "/") || file;
  const scope = isScoped ? scopeClassOf(name) : undefined;
  const imports = [...css.matchAll(IMPORT_RULE)].map(([, specifier = ""]) => specifier);
  const ownCss = css.replaceAll(IMPORT_RULE, "");
  const parsed = parseStylesheet({
    css: ownCss,
    file: name,
    scope
  });
  const warnings = [...parsed.problems];
  for (const { selectorText, declarations } of parsed.rules) {
    for (const { property, value } of declarations) {
      const warning = declarationWarning({
        file: name,
        selector: selectorText,
        property,
        value
      });
      if (warning !== null) {
        warnings.push(warning);
      }
    }
  }

  return {
    scope,
    code: `${imports.map(specifier => `import ${JSON.stringify(specifier)};\n`).join("")}import { registerStylesheet } from ${JSON.stringify(STYLESHEETS_SPECIFIER)};\nregisterStylesheet({ file: ${JSON.stringify(name)}, css: ${JSON.stringify(ownCss)}, scope: ${JSON.stringify(scope)} });\n`,
    warnings
  };
}
