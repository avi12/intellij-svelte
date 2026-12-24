import { readFileSync } from "node:fs";
import type { RegisterHooksOptions } from "node:module";
import { fileURLToPath } from "node:url";

import { isRefusedByNode, stripTypes } from "./strip-types.ts";
import { asksForText, TEXT_QUERY, textModule } from "./text-imports.ts";

/** The format Node gives a module whose types it strips. */
const TYPESCRIPT_FORMAT = "module-typescript";

/**
 * Node module hooks for the finished JavaScript that no Node the framework supports runs by itself: an import of a
 * file's text, and `using` in the head of a loop in TypeScript. The attribute of a text is taken out, as Node refuses it
 * whatever the hook answers.
 *
 * @returns Both hooks, for `registerHooks` or for hooks that do more.
 * @example
 *   registerHooks(languageHooks());
 */
export function languageHooks() {
  const hooks = {
    resolve(specifier, context, nextResolve) {
      if (!asksForText(context.importAttributes)) {
        return nextResolve(specifier, context);
      }

      const { url } = nextResolve(specifier, {
        ...context,
        importAttributes: {}
      });
      return {
        url: `${url}${TEXT_QUERY}`,
        format: "module",
        importAttributes: {},
        shortCircuit: true
      };
    },
    load(url, context, nextLoad) {
      if (url.endsWith(TEXT_QUERY)) {
        return {
          format: "module",
          source: textModule(readFileSync(fileURLToPath(url), "utf8")),
          shortCircuit: true
        };
      }

      const loaded = nextLoad(url, context);
      const source = loaded.format === TYPESCRIPT_FORMAT ? String(loaded.source) : "";
      return isRefusedByNode(source)
        ? {
            ...loaded,
            format: "module",
            source: stripTypes(source)
          }
        : loaded;
    }
  } satisfies RegisterHooksOptions;
  return hooks;
}
