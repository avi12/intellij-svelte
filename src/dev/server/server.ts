import path from "node:path";

import { createServer, createServerModuleRunner } from "vite";
import type { Plugin } from "vite";

import { createCoalescer } from "#src/dev/reload/host/host-reload.js";
import type { Frame } from "#src/messaging/frame.js";
import { bundlerResolve } from "#src/pipeline/bundle/aliases.js";
import { VIRTUAL_ENTRY } from "#src/pipeline/bundle/entry-module.js";
import { PUBLIC_DIRECTORY, PUBLIC_ENV } from "#src/pipeline/host/host-contract.js";
import { commonJsDependencies } from "#src/pipeline/load/commonjs-loader.js";
import { createStdioTransport, reserveStdout } from "#src/transport/stdio.js";
import { intellijSvelte } from "#src/vite/plugin.js";

import { createReplayTransport } from "./replay-transport.ts";
import { reloadKeepingPrevious } from "./safe-reload.ts";
import { openDevelopmentSession } from "./session.ts";

const RESOLVED_PREFIX = "\0";
const SERVER_ENVIRONMENT = "ssr";
// This file is dist/dev/server.js: the folder of the framework's own modules, which a contributor rebuilds under a run.
const FRAMEWORK_DIST = path.resolve(import.meta.dirname, "..", "..");
const FRAMEWORK_SETTLE_MS = 500;

function virtualEntry(source: string) {
  const plugin: Plugin = {
    name: "intellij-svelte:development-entry",
    resolveId: id => (id === VIRTUAL_ENTRY ? `${RESOLVED_PREFIX}${VIRTUAL_ENTRY}` : null),
    load: id => (id === `${RESOLVED_PREFIX}${VIRTUAL_ENTRY}` ? source : null)
  };
  return plugin;
}

/**
 * An error in the plugin, thrown while it renders or left unheard (stopping a run rejects what it still waits for),
 * must not end the process: it holds the link to the IDE, and the next edit may well be the fix.
 *
 * @param onBroken - Called for an error that may have left the running plugin half drawn.
 */
function keepAliveThroughErrors(onBroken: () => void) {
  function report(error: unknown) {
    // By name: the plugin's modules are Vite's copies, so its error is not an instance of this process's class.
    const isStaleRequest = error instanceof Error && error.name === "MessagingClosedError";
    if (!isStaleRequest) {
      console.error(error);
      onBroken();
    }
  }

  process.on("uncaughtException", report);
  process.on("unhandledRejection", report);
}

/**
 * Runs the plugin from source inside the Node process the IDE started, and
 * keeps it current: an edited component is swapped in place by Svelte's hot
 * update, and an edit to anything else runs the entry again over the same
 * link, so the interface changes without the IDE restarting.
 *
 * @param options - The project folder, the source of the entry module and the folders whose changes are not the plugin's.
 */
export async function startDevelopmentServer({
  root,
  entrySource,
  ignoredFolders,
  alias = {}
}: {
  root: string;
  entrySource: string;
  ignoredFolders: readonly string[];
  alias?: Readonly<Record<string, string>>;
}) {
  process.env[PUBLIC_ENV] = path.join(root, PUBLIC_DIRECTORY);
  // The IDE reads this process's stdout as the protocol; Vite's own messages go to stderr.
  reserveStdout();
  const closing = Promise.withResolvers<undefined>();
  const reloading = {
    isQueued: false,
    async run() {}
  };
  const session = openDevelopmentSession({
    transport: createReplayTransport({
      link: createStdioTransport<Frame>(),
      onClosed: () => closing.resolve(undefined)
    }),
    reload() {
      if (reloading.isQueued) {
        return;
      }

      reloading.isQueued = true;
      // Vite drops its evaluated modules right after it announces the reload; the entry runs again once it has.
      setImmediate(() => {
        reloading.isQueued = false;
        void reloading.run();
      });
    }
  });
  const health = { isBroken: false };
  keepAliveThroughErrors(() => {
    health.isBroken = true;
  });
  const server = await createServer({
    root,
    configFile: false,
    resolve: bundlerResolve({
      root,
      alias
    }),
    appType: "custom",
    clearScreen: false,
    server: {
      middlewareMode: true,
      ws: false,
      watch: {
        // The host project and its sandbox IDE write logs there; none of it is the plugin's source.
        ignored: ignoredFolders.map(folder => `**/${folder}/**`)
      }
    },
    // Nothing to pre-bundle: Vite would otherwise scan every `index.html` of the project, web view pages included.
    optimizeDeps: {
      noDiscovery: true,
      include: []
    },
    plugins: [intellijSvelte({ isDevelopment: true }), commonJsDependencies(), virtualEntry(entrySource)]
  });
  const environment = server.environments[SERVER_ENVIRONMENT];
  if (!environment) {
    throw new Error(`Vite has no "${SERVER_ENVIRONMENT}" environment to run the plugin in`);
  }

  void closing.promise.then(async () => {
    session.stop?.();
    await server.close();
    process.exit(0);
  });
  const runner = createServerModuleRunner(environment);
  // The entry imports everything before it stops the running plugin, so a failed import leaves the previous one up.
  reloading.run = async () => {
    await reloadKeepingPrevious({
      load: () => runner.import(VIRTUAL_ENTRY),
      beforeRetry: () => runner.clearCache(),
      log: line => console.error(line)
    });
  };
  // A rebuild of the framework rewrites many files in a row: reload once, after they settle.
  const frameworkRebuilt = createCoalescer({
    delayMs: FRAMEWORK_SETTLE_MS,
    run: reloading.run
  });
  server.watcher.add(FRAMEWORK_DIST);
  server.watcher.on("all", (_event, file) => {
    if (path.resolve(file).startsWith(FRAMEWORK_DIST)) {
      frameworkRebuilt.trigger();
    }
  });
  // Hot updates cannot mend a run an error broke: the next change starts the plugin afresh.
  const recovery = createCoalescer({
    delayMs: FRAMEWORK_SETTLE_MS,
    async run() {
      health.isBroken = false;
      runner.clearCache();
      await reloading.run();
    }
  });
  server.watcher.on("change", () => {
    if (health.isBroken) {
      recovery.trigger();
    }
  });
  await reloading.run();
}
