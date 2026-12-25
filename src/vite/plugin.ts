import { readFileSync } from "node:fs";

import { normalizePath } from "vite";
import type { Plugin } from "vite";

import { stylesheetModule, STYLESHEETS_FILE, STYLESHEETS_SPECIFIER } from "#src/css/stylesheet/module.js";
import { PACKAGE_NAME } from "#src/pipeline/host/host-contract.js";

import { assetModule } from "./asset-imports.ts";
import { compileSvelte, isStylesheetFile, isSvelteFile } from "./compile.ts";
import { bundledSyntax } from "./javascript/bundled-syntax.ts";
import { classFieldsTsconfig, readTypeScript, standardClassFields } from "./javascript/class-fields.ts";
import { TEXT_QUERY, textModule } from "./javascript/text-imports.ts";
import { isPatchedRuntime, patchSvelteRuntime } from "./runtime-patch.ts";
import { loadSvelteSettings, type SvelteSettings } from "./svelte/svelte-settings.ts";

const PLUGIN_NAME = PACKAGE_NAME;
// Svelte's client build, the one that mounts components, is behind the browser condition.
const RESOLVE_CONDITIONS = ["browser", "svelte", "module", "import", "default"];
const QUERY = /[?#].*$/u;
// Not `.css`, so no CSS plugin of Vite takes the module for a stylesheet.
const STYLESHEET_MODULE_SUFFIX = ".css.js";
const JAVASCRIPT_SUFFIX = ".js";
// A name of its own beside the file's, so no plugin of Vite reads the text of a `.json` as JSON
const TEXT_MODULE_SUFFIX = ".text.js";
const SCRIPT = /\.[cm]?[jt]sx?$/u;
const COMPONENT_SUFFIX = ".svelte";

/**
 * The Vite plugin that turns a plugin's sources into what the Node process
 * runs: `.svelte` files and rune modules are compiled for the client runtime, after the preprocessors of the project's
 * `svelte.config.*`,
 * Svelte resolves to its browser build, and the files of its runtime that
 * assume a real DOM are read with the edits of `runtime-patch.ts`.
 *
 * Production only: `dev` runs on `svelte-hot`, which reads no Vite config.
 *
 * @example
 *   export default { plugins: [intellijSvelte()] };
 * @returns The plugin, for `plugins` in a Vite config.
 */
export function intellijSvelte() {
  const project = {
    root: "",
    isBuild: false
  };
  let settings: SvelteSettings | undefined;
  let tsconfig: string | undefined;
  const warned = new Set<string>();
  const plugin: Plugin = {
    name: PLUGIN_NAME,
    enforce: "pre",
    config({ root = process.cwd() }, { command }) {
      tsconfig = classFieldsTsconfig(root);
      return {
        ...(tsconfig !== undefined &&
          standardClassFields({
            tsconfig,
            isBuild: command === "build"
          })),
        resolve: {
          conditions: RESOLVE_CONDITIONS
        },
        ssr: {
          noExternal: true,
          resolve: {
            conditions: RESOLVE_CONDITIONS
          }
        }
      };
    },
    async configResolved({ root, command }) {
      project.root = root;
      project.isBuild = command === "build";
      settings = await loadSvelteSettings(root);
    },
    async resolveId(source, importer, options) {
      if (source === STYLESHEETS_SPECIFIER) {
        // Module ids use forward slashes: a Windows path as it is would load a second registry nobody reads
        return normalizePath(STYLESHEETS_FILE);
      }

      if (source.endsWith(TEXT_QUERY)) {
        const file = await this.resolve(source.slice(0, -TEXT_QUERY.length), importer, {
          ...options,
          skipSelf: true
        });
        return file && !file.external ? `${file.id.replace(QUERY, "")}${TEXT_MODULE_SUFFIX}` : null;
      }

      // A `.css` import becomes a module that registers the stylesheet, not a file Vite emits.
      if (!isStylesheetFile(source)) {
        return null;
      }

      const resolved = await this.resolve(source, importer, {
        ...options,
        skipSelf: true
      });
      return resolved && !resolved.external ? `${resolved.id.replace(QUERY, "")}${JAVASCRIPT_SUFFIX}` : null;
    },
    load(id) {
      if (id.endsWith(TEXT_MODULE_SUFFIX)) {
        return textModule(readFileSync(id.slice(0, -TEXT_MODULE_SUFFIX.length), "utf8"));
      }

      const asset = assetModule({
        id,
        ...project
      });
      if (asset !== undefined) {
        return asset;
      }

      if (!id.endsWith(STYLESHEET_MODULE_SUFFIX)) {
        return null;
      }

      const file = id.slice(0, -JAVASCRIPT_SUFFIX.length);
      const { code, warnings } = stylesheetModule({
        file,
        css: readFileSync(file, "utf8")
      });
      for (const message of warnings) {
        this.warn(message);
      }
      return code;
    },
    async transform(source, id) {
      const filename = id.replace(QUERY, "");
      if (isPatchedRuntime(filename)) {
        return {
          code: patchSvelteRuntime({
            filename,
            source
          }),
          map: null
        };
      }

      if (!isSvelteFile(filename)) {
        const code = SCRIPT.test(filename)
          ? await bundledSyntax({
              code: source,
              filename
            })
          : undefined;
        const serverTsconfig = project.isBuild ? undefined : tsconfig;
        const read =
          serverTsconfig === undefined
            ? undefined
            : await readTypeScript({
                code: code ?? source,
                filename,
                tsconfig: serverTsconfig
              });
        if (read) {
          // Most are about the project's configuration, and come again with every file
          for (const { message } of read.warnings.filter(({ message }) => !warned.has(message))) {
            warned.add(message);
            this.warn(message);
          }
          return {
            code: read.code,
            map: read.map ?? null
          };
        }

        return code === undefined
          ? null
          : {
              code,
              map: null
            };
      }

      const isPreprocessed = filename.endsWith(COMPONENT_SUFFIX) && settings?.hasConfig();
      const processed = isPreprocessed
        ? await settings?.preprocess({
            id: filename,
            source
          })
        : undefined;
      for (const input of processed?.inputs ?? []) {
        this.addWatchFile(input);
      }

      if (processed && "error" in processed) {
        this.error(`${filename}: ${processed.error}`);
      }

      const compiled = compileSvelte({
        filename,
        source: processed?.code ?? source,
        compilerOptions: processed?.compilerOptions,
        sourcemap: processed?.map,
        onWarning: message => this.warn(message)
      });
      return {
        code:
          (await bundledSyntax({
            code: compiled,
            filename: `${filename}${JAVASCRIPT_SUFFIX}`
          })) ?? compiled,
        map: null
      };
    }
  };
  return plugin;
}
