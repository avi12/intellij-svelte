import { readFileSync } from "node:fs";
import type { RegisterHooksOptions } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

import { stylesheetModule, STYLESHEETS_FILE, STYLESHEETS_SPECIFIER } from "#src/css/stylesheet/module.js";

import { compileSvelte, isStylesheetFile, isSvelteFile } from "./compile.ts";
import { isPatchedRuntime, patchSvelteRuntime } from "./runtime-patch.ts";
import { resolveSvelte } from "./svelte-resolve.ts";

/**
 * Node module hooks that run `.svelte` files from source: Svelte resolves to
 * its browser build, the one that mounts components, and a `.svelte` file is
 * compiled as it loads, and the files of Svelte's runtime the package reads
 * with edits are edited (`runtime-patch.ts`). The development run and the
 * tests use these hooks; a release is bundled by the Vite plugin.
 *
 * @returns The hooks, for `register` from `node:module`.
 */
export function svelteHooks() {
  const hooks: RegisterHooksOptions = {
    resolve(specifier, context, nextResolve) {
      return specifier === STYLESHEETS_SPECIFIER
        ? {
            url: pathToFileURL(STYLESHEETS_FILE).href,
            shortCircuit: true
          }
        : resolveSvelte(specifier, context, nextResolve);
    },
    load(url, context, nextLoad) {
      if (isStylesheetFile(url)) {
        const file = fileURLToPath(url);
        const { code, warnings } = stylesheetModule({
          file,
          css: readFileSync(file, "utf8")
        });
        for (const message of warnings) {
          console.warn(message);
        }
        return {
          format: "module",
          source: code,
          shortCircuit: true
        };
      }

      if (!isSvelteFile(url)) {
        const loaded = nextLoad(url, context);
        const isPatched = isPatchedRuntime(url) && loaded.source != null;
        return isPatched
          ? {
              ...loaded,
              source: patchSvelteRuntime({
                filename: url,
                source: String(loaded.source)
              })
            }
          : loaded;
      }

      const filename = fileURLToPath(url);
      return {
        format: "module",
        source: compileSvelte({
          filename,
          source: readFileSync(filename, "utf8"),
          onWarning: message => console.warn(message)
        }),
        shortCircuit: true
      };
    }
  };
  return hooks;
}
