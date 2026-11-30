import { readFileSync } from "node:fs";

import type { Plugin } from "vite";

import { stylesheetModule, STYLESHEETS_FILE, STYLESHEETS_SPECIFIER } from "#src/css/stylesheet/module.js";

import { assetModule } from "./asset-imports.ts";
import { compileSvelte, isStylesheetFile, isSvelteFile } from "./compile.ts";
import { isPatchedRuntime, patchSvelteRuntime } from "./runtime-patch.ts";

const PLUGIN_NAME = "intellij-svelte";
// Svelte's client build, the one that mounts components, is behind the browser condition.
const RESOLVE_CONDITIONS = ["browser", "svelte", "module", "import", "default"];
const DEVELOPMENT_CONDITION = "development";
const QUERY = /[?#].*$/u;
// Not `.css`, so no CSS plugin of Vite takes the module for a stylesheet.
const STYLESHEET_MODULE_SUFFIX = ".css.js";
const JAVASCRIPT_SUFFIX = ".js";

/**
 * The Vite plugin that turns a plugin's sources into what the Node process
 * runs: `.svelte` files and rune modules are compiled for the client runtime,
 * Svelte resolves to its browser build, and the files of its runtime that
 * assume a real DOM are read with the edits of `runtime-patch.ts`.
 *
 * @param options - `isDevelopment` compiles components for hot updates.
 * @returns The plugin, for `plugins` in a Vite config.
 */
export function intellijSvelte({ isDevelopment = false }: { isDevelopment?: boolean } = {}) {
  const conditions = isDevelopment ? [DEVELOPMENT_CONDITION, ...RESOLVE_CONDITIONS] : RESOLVE_CONDITIONS;
  const project = {
    root: "",
    isBuild: false
  };
  const plugin: Plugin = {
    name: PLUGIN_NAME,
    enforce: "pre",
    config() {
      return {
        resolve: {
          conditions
        },
        ssr: {
          noExternal: true,
          resolve: {
            conditions
          }
        }
      };
    },
    configResolved({ root, command }) {
      project.root = root;
      project.isBuild = command === "build";
    },
    async resolveId(source, importer, options) {
      if (source === STYLESHEETS_SPECIFIER) {
        return STYLESHEETS_FILE;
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
    transform(source, id) {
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

      if (isSvelteFile(filename)) {
        return {
          code: compileSvelte({
            filename,
            source,
            isDevelopment,
            onWarning: message => this.warn(message)
          }),
          map: null
        };
      }

      return null;
    }
  };
  return plugin;
}
