import { build } from "vite";
import type { Plugin } from "vite";

import { BUNDLE_FILE } from "#src/pipeline/host/host-contract.js";
import { intellijSvelte } from "#src/vite/plugin.js";

import { bundlerResolve } from "./aliases.ts";
import { VIRTUAL_ENTRY } from "./entry-module.ts";

const RESOLVED_PREFIX = "\0";

function virtualEntry(source: string) {
  const plugin: Plugin = {
    name: "intellij-svelte:entry",
    resolveId: id => (id === VIRTUAL_ENTRY ? `${RESOLVED_PREFIX}${VIRTUAL_ENTRY}` : null),
    load: id => (id === `${RESOLVED_PREFIX}${VIRTUAL_ENTRY}` ? source : null)
  };
  return plugin;
}

/**
 * Bundles the entry module and everything it reaches into one file Node runs:
 * the plugin's dependencies are inlined, so what ships needs no node_modules,
 * and what the entrypoints never import is shaken out.
 *
 * @param options - The project folder, the entry source, where the file goes, whether it is written (a
 *   development run only needs to know what the bundle holds), and the config's `vite.resolve.alias`.
 * @returns The ids of the modules the bundle holds.
 */
export async function bundlePlugin({
  root,
  entrySource,
  outDir,
  isMinified,
  isWritten,
  alias = {}
}: {
  root: string;
  entrySource: string;
  outDir: string;
  isMinified: boolean;
  isWritten: boolean;
  alias?: Readonly<Record<string, string>>;
}) {
  const moduleIds: string[] = [];
  const recorder: Plugin = {
    name: "intellij-svelte:modules",
    generateBundle(_options, bundle) {
      for (const output of Object.values(bundle)) {
        if (output.type === "chunk") {
          moduleIds.push(...Object.keys(output.modules));
        }
      }
    }
  };
  await build({
    root,
    configFile: false,
    logLevel: "warn",
    resolve: bundlerResolve({
      root,
      alias
    }),
    plugins: [intellijSvelte(), virtualEntry(entrySource), recorder],
    build: {
      ssr: true,
      target: "node24",
      outDir,
      write: isWritten,
      emptyOutDir: true,
      minify: isMinified,
      rollupOptions: {
        input: VIRTUAL_ENTRY,
        output: {
          format: "es",
          entryFileNames: BUNDLE_FILE,
          codeSplitting: false
        }
      }
    }
  });

  return moduleIds;
}
