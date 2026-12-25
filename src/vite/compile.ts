import * as bundledCompiler from "svelte/compiler";

import { stylesheetModule } from "#src/css/stylesheet/module.js";
import { withScopedInstances } from "#src/css/stylesheet/scope-markup.js";

import { stripTypes } from "./javascript/strip-types.ts";
import { earlyDisposal, readUsing } from "./javascript/using.ts";
import { withFilledBlocks } from "./svelte/style-blocks.ts";

const SVELTE_COMPONENT = /\.svelte$/u;
const SVELTE_MODULE = /\.svelte\.(?:ts|js)$/u;
const STYLESHEET = /\.css$/u;
const QUERY = /[?#].*$/u;
const TYPESCRIPT_MODULE = /\.ts$/u;
const ACCESSIBILITY_WARNING_PREFIX = "a11y_";

/** The part of `svelte/compiler` a compile uses. */
export type SvelteCompiler = Pick<typeof bundledCompiler, "compile" | "compileModule" | "parse">;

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

// The project's own filter still hears every warning that is kept, and may drop more.
function combinedFilter(projectFilter: unknown) {
  return (warning: { code: string }) =>
    isRelevantWarning(warning) && (typeof projectFilter !== "function" || Boolean(projectFilter(warning)));
}

// A resource its script would close too early is refused. A component's `<style>` is not Svelte's: it is a stylesheet of
// the whole tree, read by the style engine, and Svelte would drop the selectors it cannot find an element for (every
// component of the tree is a component, not an element). It is blanked out, keeping the lines, and
// registered by the module the component imports.
function readComponent({ filename, source, compiler }: { filename: string; source: string; compiler: SvelteCompiler }) {
  const root = compiler.parse(withFilledBlocks(source), {
    filename,
    modern: true
  });
  const early = earlyDisposal({
    root,
    source
  });
  if (early !== undefined) {
    throw new Error(early);
  }

  const { css } = root;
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

function mapComment({ map }: { map: { toUrl(): string } }) {
  return `//# sourceMappingURL=${map.toUrl()}`;
}

/**
 * Compiles a component, or a module that uses runes, to the JavaScript the
 * client runtime runs. A `<style>` block becomes a call that registers its
 * stylesheet (the style engine), and a stylesheet's unsupported selectors and properties are reported to `onWarning`.
 *
 * @param options - The file's name and source, whether it is compiled for the development server (hot updates on),
 *   whether the code carries its source map,
 *   where warnings go, the compiler to use (the package's own by default), and what the project's Svelte config and
 *   preprocessors gave a component: its `compilerOptions` and the preprocessors' source map.
 * @returns JavaScript source.
 */
export function compileSvelte({
  filename,
  source,
  isDevelopment = false,
  hasSourceMap = false,
  onWarning = () => {},
  compiler = bundledCompiler,
  compilerOptions = {},
  sourcemap
}: {
  filename: string;
  source: string;
  isDevelopment?: boolean;
  hasSourceMap?: boolean;
  onWarning?(message: string): void;
  compiler?: SvelteCompiler;
  compilerOptions?: Readonly<Record<string, unknown>> | undefined;
  sourcemap?: object | undefined;
}) {
  const isOwnCompiler = compiler === bundledCompiler;
  if (isOwnCompiler) {
    readUsing(import.meta.resolve("svelte/compiler"));
  }

  const isComponent = SVELTE_COMPONENT.test(filename);
  if (isComponent) {
    const { markup, stylesheet } = readComponent({
      filename,
      source,
      compiler
    });
    const hasStyle = stylesheet.trim() !== "";
    const registration = stylesheetModule({
      file: filename,
      css: stylesheet,
      isScoped: true,
      isDevelopment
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
    // What the tree and the dev server depend on comes after the project's options, so it wins
    const compiled = compiler.compile(scoped, {
      ...compilerOptions,
      ...(sourcemap && {
        sourcemap
      }),
      filename,
      generate: "client",
      css: "external",
      dev: isDevelopment,
      hmr: isDevelopment,
      warningFilter: combinedFilter(compilerOptions["warningFilter"])
    }).js;
    // The map goes last: a source map comment counts only at the end of a module.
    return [
      compiled.code,
      ...(hasStyle ? [registration.code] : []),
      ...(hasSourceMap ? [mapComment(compiled)] : [])
    ].join("\n");
  }

  const isTypeScript = TYPESCRIPT_MODULE.test(filename);
  const javascript = isTypeScript ? stripTypes(source) : source;
  const compiled = compiler.compileModule(javascript, {
    filename,
    generate: "client",
    dev: isDevelopment
  }).js;
  // Types are blanked out, not cut out, so the map's lines and columns are those of the file.
  return hasSourceMap ? `${compiled.code}\n${mapComment(compiled)}` : compiled.code;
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
