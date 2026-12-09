import { readFileSync } from "node:fs";
import type { RegisterHooksOptions } from "node:module";
import { fileURLToPath } from "node:url";

import { jsonModule } from "#src/dev/native/compiler/module-source.js";

// Dependencies are imported by Node as published. A package written for a bundler leaves out extensions and the
// attribute of a JSON import, which these hooks make up for.

const DEPENDENCY_DIRECTORY = "/node_modules/";
const RELATIVE_SPECIFIER = /^\.{1,2}(?:\/|$)/u;
const TRAILING_SLASH = /\/$/u;
const JSON_FILE = /\.json(?:\?|$)/u;
/** What a bundler tries after a specifier that names no file, in its order. */
const COMPLETIONS = [".js", ".mjs", ".cjs", ".json", "/index.js", "/index.mjs", "/index.cjs", "/index.json"];
const COMPLETABLE_CODES: ReadonlySet<unknown> = new Set(["ERR_MODULE_NOT_FOUND", "ERR_UNSUPPORTED_DIR_IMPORT"]);

function isCompletable(error: unknown) {
  return error instanceof Error && "code" in error && COMPLETABLE_CODES.has(error.code);
}

/** What `resolve` finds for the first completion of `specifier` that names a file. */
function completed<Resolved>({ specifier, resolve }: { specifier: string; resolve: (path: string) => Resolved }) {
  for (const completion of COMPLETIONS) {
    try {
      return resolve(`${specifier.replace(TRAILING_SLASH, "")}${completion}`);
    } catch (error) {
      if (!isCompletable(error)) {
        throw error;
      }
    }
  }

  return undefined;
}

/**
 * Node module hooks that load a dependency's extensionless relative imports and its JSON imports without
 * `with { type: "json" }`.
 *
 * @returns The hooks, for `registerHooks` from `node:module`.
 * @example
 *   registerHooks(dependencyHooks());
 */
export function dependencyHooks() {
  const hooks: RegisterHooksOptions = {
    resolve(specifier, context, nextResolve) {
      try {
        return nextResolve(specifier, context);
      } catch (error) {
        const isFromDependency = context.parentURL?.includes(DEPENDENCY_DIRECTORY) ?? false;
        const isIncomplete = isFromDependency && RELATIVE_SPECIFIER.test(specifier) && isCompletable(error);
        const found = isIncomplete
          ? completed({
              specifier,
              resolve: path => nextResolve(path, context)
            })
          : undefined;
        if (found === undefined) {
          throw error;
        }

        return found;
      }
    },
    load(url, context, nextLoad) {
      const isBareJson =
        url.includes(DEPENDENCY_DIRECTORY) &&
        JSON_FILE.test(url) &&
        !context.conditions.includes("require") &&
        context.importAttributes.type === undefined;
      return isBareJson
        ? {
            format: "module",
            source: jsonModule(readFileSync(fileURLToPath(url), "utf8")),
            shortCircuit: true
          }
        : nextLoad(url, context);
    }
  };
  return hooks;
}
