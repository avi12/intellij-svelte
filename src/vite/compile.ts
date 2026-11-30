import { stripTypeScriptTypes } from "node:module";

import { compile, compileModule, parse } from "svelte/compiler";

import { stylesheetModule } from "#src/css/stylesheet/module.js";
import { withScopedInstances } from "#src/css/stylesheet/scope-markup.js";

const SVELTE_COMPONENT = /\.svelte$/u;
const SVELTE_MODULE = /\.svelte\.(?:ts|js)$/u;
const STYLESHEET = /\.css$/u;
const QUERY = /[?#].*$/u;
const TYPESCRIPT_MODULE = /\.ts$/u;
const ACCESSIBILITY_WARNING_PREFIX = "a11y_";

// Warnings about markup written for HTML, which a native widget tree is not.
function isRelevantWarning({ code }: { code: string }) {
  return !code.startsWith(ACCESSIBILITY_WARNING_PREFIX);
}

/**
 * Whether a path or URL is a Svelte component or a module with runes.
 *
 * @param location - A file path or a `file:` URL.
 * @returns `true` for `.svelte`, `.svelte.ts` and `.svelte.js`.
 */
export function isSvelteFile(location: string) {
  return SVELTE_COMPONENT.test(location) || SVELTE_MODULE.test(location);
}

// A component's `<style>` is not Svelte's: it is a stylesheet of the whole tree, read by `src/css`, and Svelte
// would drop the selectors it cannot find an element for (every component of the tree is a component, not an
// element). It is blanked out, keeping the lines, and registered by the module the component imports.
function splitStyle({ filename, source }: { filename: string; source: string }) {
  const { css } = parse(source, {
    filename,
    modern: true
  });
  if (!css) {
    return {
      markup: source,
      stylesheet: ""
    };
  }

  const blanked = source.slice(css.start, css.end).replaceAll(/[^\n]/gu, " ");
  return {
    markup: source.slice(0, css.start) + blanked + source.slice(css.end),
    stylesheet: source.slice(css.content.start, css.content.end)
  };
}

/**
 * Compiles a component, or a module that uses runes, to the JavaScript the
 * client runtime runs. A `<style>` block becomes a call that registers its
 * stylesheet (`src/css`), and a stylesheet's unsupported selectors and properties are reported to `onWarning`.
 *
 * @param options - The file's name and source, whether it is compiled for the development server (hot updates on),
 *   and where warnings go.
 * @returns JavaScript source.
 */
export function compileSvelte({
  filename,
  source,
  isDevelopment = false,
  onWarning = () => {}
}: {
  filename: string;
  source: string;
  isDevelopment?: boolean;
  onWarning?(message: string): void;
}) {
  const isComponent = SVELTE_COMPONENT.test(filename);
  if (isComponent) {
    const { markup, stylesheet } = splitStyle({
      filename,
      source
    });
    const hasStyle = stylesheet.trim() !== "";
    const registration = stylesheetModule({
      file: filename,
      css: stylesheet,
      isScoped: true
    });
    for (const warning of registration.warnings) {
      onWarning(warning);
    }
    const scoped =
      hasStyle && registration.scope !== undefined
        ? withScopedInstances({
            source: markup,
            scope: registration.scope
          })
        : markup;
    const compiled = compile(scoped, {
      filename,
      generate: "client",
      css: "external",
      dev: isDevelopment,
      hmr: isDevelopment,
      warningFilter: isRelevantWarning
    }).js.code;
    return hasStyle
      ? `${compiled}
${registration.code}`
      : compiled;
  }

  const isTypeScript = TYPESCRIPT_MODULE.test(filename);
  const javascript = isTypeScript ? stripTypeScriptTypes(source) : source;
  return compileModule(javascript, {
    filename,
    generate: "client",
    dev: isDevelopment
  }).js.code;
}

/**
 * Whether a path is a plain stylesheet file.
 *
 * @param location - A file path or a `file:` URL.
 * @returns `true` for `.css`.
 */
export function isStylesheetFile(location: string) {
  return STYLESHEET.test(location.replace(QUERY, ""));
}
