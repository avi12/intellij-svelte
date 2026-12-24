import { readFileSync } from "node:fs";
import { createRequire, registerHooks } from "node:module";
import { fileURLToPath } from "node:url";
import { compileFunction } from "node:vm";

// `using` in what an editor and `svelte-check` read. They `require` Svelte's compiler, which is one bundled file with a
// parser of its own inside, where `using.ts` reaches the parser of the compiler that is imported. They load the
// project's `svelte.config.js` first or soon after, so the setup it calls has that file read with one number changed.

const BUNDLED_COMPILER = /[\\/]svelte[\\/]compiler[\\/]index\.js$/u;
/** Where the bundled parser asks for the version that has `using`. */
const ASKED_VERSION =
  /(?<=isUsingKeyword\s*=\s*function\s*\([^)]*\)\s*\{\s*if\s*\(\s*this\.options\.ecmaVersion\s*<\s*)17/u;
/** The version Svelte reads a script as. */
const SVELTE_VERSION = "16";
const MODULE_PARAMETERS = ["exports", "require", "module", "__filename", "__dirname"];

let isReading = false;

/**
 * The bundled compiler's text, with a parser that reads `using`.
 *
 * @param source - `svelte/compiler/index.js` as Svelte ships it.
 * @returns The edited text; the text as it is when the parser asks for no version there.
 * @example
 *   const code = bundledReadingUsing(readFileSync(file, "utf8"));
 */
export function bundledReadingUsing(source: string) {
  return source.replace(ASKED_VERSION, SVELTE_VERSION);
}

/** Has one that was loaded already answer with what the edited text gives. */
function replaceLoaded(module: NodeJS.Module) {
  const { filename } = module;
  const exports: unknown = module.exports;
  const run = compileFunction(bundledReadingUsing(readFileSync(filename, "utf8")), MODULE_PARAMETERS, { filename });
  const edited = {
    exports: {}
  };
  run(edited.exports, createRequire(filename), edited, filename, import.meta.dirname);

  if (typeof exports === "object" && exports !== null) {
    Object.assign(exports, edited.exports);
  }
}

/**
 * Has the Svelte compiler that `svelte-check` or an editor loads in this process read `using` and `await using`.
 *
 * @example
 *   readUsingInChecks();
 */
export function readUsingInChecks() {
  if (isReading) {
    return;
  }

  isReading = true;
  const { cache } = createRequire(import.meta.url);
  for (const [file, module] of Object.entries(cache)) {
    const isLoaded = module && BUNDLED_COMPILER.test(file);
    if (isLoaded) {
      replaceLoaded(module);
    }
  }

  registerHooks({
    load(url, context, nextLoad) {
      const loaded = nextLoad(url, context);
      const isCompiler =
        url.startsWith("file:") && BUNDLED_COMPILER.test(fileURLToPath(url)) && loaded.source !== undefined;
      return isCompiler
        ? {
            ...loaded,
            source: bundledReadingUsing(String(loaded.source))
          }
        : loaded;
    }
  });
}
