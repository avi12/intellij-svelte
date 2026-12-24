import { createServer, createServerModuleRunner } from "vite";

import { bundlerResolve } from "#src/pipeline/bundle/aliases.js";
import { installPolyfills } from "#src/polyfills/table.js";
import { intellijSvelte } from "#src/vite/plugin.js";

import { commonJsDependencies } from "./commonjs-loader.ts";

const SERVER_ENVIRONMENT = "ssr";

/**
 * Loads modules through the resolver the bundle uses (config aliases, `tsconfig` `paths`, `.ts` and `.svelte`), so
 * what builds also discovers.
 *
 * @param options - The project folder and the config's aliases.
 * @returns `load` imports a file's exports; `close` stops the loader.
 */
export async function createEntryLoader({
  root,
  alias = {}
}: {
  root: string;
  alias?: Readonly<Record<string, string>>;
}) {
  // The bundle brings along what its code needs of the language; here the code runs without one
  installPolyfills();
  const server = await createServer({
    root,
    configFile: false,
    logLevel: "warn",
    resolve: bundlerResolve({
      root,
      alias
    }),
    appType: "custom",
    clearScreen: false,
    server: {
      middlewareMode: true,
      ws: false,
      watch: null
    },
    // Nothing to pre-bundle: Vite would otherwise scan every `index.html` of the project, web view pages included.
    optimizeDeps: {
      noDiscovery: true,
      include: []
    },
    plugins: [intellijSvelte(), commonJsDependencies()]
  });
  const environment = server.environments[SERVER_ENVIRONMENT];
  if (!environment) {
    await server.close();
    throw new Error(`Vite has no "${SERVER_ENVIRONMENT}" environment to read the entrypoints in`);
  }

  const runner = createServerModuleRunner(environment);
  return {
    load: (file: string) => runner.import(file),
    close: () => server.close()
  };
}
