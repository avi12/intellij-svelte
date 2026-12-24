import { existsSync, readFileSync } from "node:fs";
import type { RegisterHooksOptions } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { stylesheetModule, STYLESHEETS_FILE, STYLESHEETS_SPECIFIER } from "#src/css/stylesheet/module.js";

import { compileSvelte, isStylesheetFile, isSvelteFile } from "./compile.ts";
import { languageHooks } from "./javascript/language-hooks.ts";
import { TEXT_QUERY } from "./javascript/text-imports.ts";
import { isPatchedRuntime, patchSvelteRuntime } from "./runtime-patch.ts";
import { resolveSvelte } from "./svelte/svelte-resolve.ts";
import { loadSvelteSettingsSync } from "./svelte/svelte-settings.ts";

const COMPONENT_SUFFIX = ".svelte";

// The folder of the package a file is in, which is where its Svelte config is.
function projectOf(file: string) {
  let folder = path.dirname(file);
  while (!existsSync(path.join(folder, "package.json")) && folder !== path.dirname(folder)) {
    folder = path.dirname(folder);
  }

  return folder;
}

// What the project's preprocessors make of a component; a project with no config keeps its source.
function createPreprocessor() {
  const projects = new Map<string, ReturnType<typeof loadSvelteSettingsSync>>();
  return ({ filename, source }: { filename: string; source: string }) => {
    const isComponent = filename.endsWith(COMPONENT_SUFFIX);
    if (!isComponent) {
      return undefined;
    }

    const root = projectOf(filename);
    const settings = projects.get(root) ?? loadSvelteSettingsSync(root);
    projects.set(root, settings);

    if (!settings.hasConfig()) {
      return undefined;
    }

    const processed = settings.preprocessSync({
      id: filename,
      source
    });
    if ("error" in processed) {
      throw new Error(`${filename}: ${processed.error}`);
    }

    return processed;
  };
}

/**
 * Node module hooks that run `.svelte` files from source, after the preprocessors of the project's
 * `svelte.config.*`: Svelte resolves to
 * its browser build, the one that mounts components, and a `.svelte` file is
 * compiled as it loads, and the files of Svelte's runtime the package reads
 * with edits are edited (`runtime-patch.ts`). The development run and the
 * tests use these hooks; a release is bundled by the Vite plugin.
 *
 * @returns The hooks, for `register` from `node:module`.
 */
export function svelteHooks() {
  const preprocess = createPreprocessor();
  const language = languageHooks();
  const hooks: RegisterHooksOptions = {
    resolve(specifier, context, nextResolve) {
      return specifier === STYLESHEETS_SPECIFIER
        ? {
            url: pathToFileURL(STYLESHEETS_FILE).href,
            shortCircuit: true
          }
        : language.resolve(specifier, context, (wanted, given) =>
            resolveSvelte(
              wanted,
              {
                ...context,
                ...given
              },
              nextResolve
            )
          );
    },
    load(url, context, nextLoad) {
      const isText = url.endsWith(TEXT_QUERY);
      if (isText) {
        return language.load(url, context, nextLoad);
      }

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
        const loaded = language.load(url, context, nextLoad);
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
      const source = readFileSync(filename, "utf8");
      const processed = preprocess({
        filename,
        source
      });
      return {
        format: "module",
        source: compileSvelte({
          filename,
          source: processed?.code ?? source,
          compilerOptions: processed?.compilerOptions,
          sourcemap: processed?.map,
          onWarning: message => console.warn(message)
        }),
        shortCircuit: true
      };
    }
  };
  return hooks;
}
