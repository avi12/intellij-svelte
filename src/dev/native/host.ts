import { writeFileSync } from "node:fs";
import path from "node:path";

import { z } from "zod";

import { STYLESHEETS_FILE, STYLESHEETS_SPECIFIER } from "#src/css/stylesheet/module.js";
import { keepAliveThroughErrors } from "#src/dev/server/keep-alive.js";
import { createCurrentTransport } from "#src/dev/server/live/current-transport.js";
import { createReplayTransport } from "#src/dev/server/replay-transport.js";
import { openDevelopmentSession } from "#src/dev/server/session.js";
import { mirrorAcrossProcesses } from "#src/dev/state/wire/across-processes.js";
import { DEV_STATUS_ENV, devStatusFile } from "#src/dev/status.js";
import type { Frame } from "#src/messaging/frame.js";
import { watchAddonBuild } from "#src/native-addon/building/dev-watch.js";
import { installAddon } from "#src/native-addon/current.js";
import { RUNTIME_ADDON } from "#src/native-addon/load.js";
import { bundlerResolve } from "#src/pipeline/bundle/aliases.js";
import {
  DEV_FRAMEWORK_MOVED_FILE,
  DEV_HELD_FILE,
  DEV_MANIFEST_ENV,
  DEV_MANIFEST_FILE,
  PUBLIC_DIRECTORY,
  PUBLIC_ENV
} from "#src/pipeline/host/host-contract.js";
import { redrawImages } from "#src/renderer/image-attributes.js";
import { createStdioTransport, reserveStdout } from "#src/transport/stdio.js";

import type { createCompiler } from "./compiler/compiler.ts";
import { parseEngine } from "./loading/engine-module.ts";
import { reloadable, reloadableOnUse } from "./loading/reload-modules.ts";
import { adoptConfiguredModuleFormat, ModuleFormat, moduleFormat } from "./module-format.ts";
import { type Server, superviseServer } from "./processes/server-process.ts";
import type { RuntimeMessage } from "./protocol.ts";
import { connectRuntime } from "./runtime.ts";
import { watchAssets } from "./watch/asset-watch.ts";
import { watchFrameworkMove } from "./watch/framework-move.ts";
import { watchDevicesAddonOnUse, watchGpuAddonOnUse } from "./watch/optional-addons.ts";

// This file is dist/dev/native/host.js: the folder of the framework's own modules, which a contributor rebuilds
// under a run. An installed package's never changes.
const FRAMEWORK_DIST = path.resolve(import.meta.dirname, "..", "..");

const compilerModule = z.object({
  createCompiler: z.custom<typeof createCompiler>(value => typeof value === "function")
});

function serverArguments({
  root,
  entryFile,
  ignoredFolders,
  alias
}: {
  root: string;
  entryFile: string;
  ignoredFolders: readonly string[];
  alias: Readonly<Record<string, string>>;
}) {
  const isInstalled = FRAMEWORK_DIST.split(path.sep).includes("node_modules");
  const aliases = Object.entries(
    bundlerResolve({
      root,
      alias
    }).alias
  );
  return [
    ["--root", root],
    ["--entry", entryFile],
    ["--hold", path.join(path.dirname(entryFile), DEV_HELD_FILE)],
    ["--module", `${STYLESHEETS_SPECIFIER}=${STYLESHEETS_FILE}`],
    ...(isInstalled ? [] : [["--framework", FRAMEWORK_DIST]]),
    ...(moduleFormat() === ModuleFormat.FUNCTION ? [["--module-format", ModuleFormat.FUNCTION]] : []),
    ...ignoredFolders.map(folder => ["--ignore", folder]),
    ...aliases.map(([find, target]) => ["--alias", `${find}=${target}`])
  ].flat();
}

/**
 * Runs the plugin from source inside the Node process the IDE started, and keeps it current: this process keeps the
 * link to the IDE and runs the plugin's modules, and `svelte-hot`, which it starts, watches, transforms and says what
 * to swap. The server talks over its own pipes, so the IDE's stay the protocol's.
 *
 * @param options - The project folder, the entry module's file, the folders whose changes are not the plugin's,
 *   the config's import aliases, and the runtime addon's cargo build, which is loaded and swapped on every rebuild.
 * @example
 *   await startDevelopmentServer({ root, entryFile, ignoredFolders: [".intellij-svelte"] });
 */
export async function startDevelopmentServer({
  root,
  entryFile,
  ignoredFolders,
  alias = {},
  moduleFormat: configuredModuleFormat,
  addonArtifact
}: {
  root: string;
  entryFile: string;
  ignoredFolders: readonly string[];
  alias?: Readonly<Record<string, string>>;
  moduleFormat?: string;
  addonArtifact?: string;
}) {
  adoptConfiguredModuleFormat(configuredModuleFormat);
  process.env[PUBLIC_ENV] = path.join(root, PUBLIC_DIRECTORY);
  process.env[DEV_MANIFEST_ENV] = path.join(path.dirname(entryFile), DEV_MANIFEST_FILE);
  process.env[DEV_STATUS_ENV] = devStatusFile(root);
  reserveStdout();
  const addonWatch =
    addonArtifact === undefined
      ? undefined
      : watchAddonBuild({
          artifact: addonArtifact,
          kind: RUNTIME_ADDON,
          install: installAddon
        });
  const devicesWatch = watchDevicesAddonOnUse();
  const gpuWatch = watchGpuAddonOnUse();
  const assetsWatch = watchAssets({
    root,
    onChange: redrawImages
  });
  const closing = Promise.withResolvers<undefined>();
  const connected: { runtime?: Awaited<ReturnType<typeof connectRuntime>> } = {};
  const session = openDevelopmentSession({
    transport: createReplayTransport({
      link: createCurrentTransport({
        link: createStdioTransport<Frame>(),
        // Nothing to wait for until the runtime is connected
        sync: async () => connected.runtime?.sync()
      }),
      onClosed: () => closing.resolve(undefined)
    }),
    // The server decides what runs again.
    reload() {},
    mirror: mirrorAcrossProcesses()
  });
  const args = serverArguments({
    root,
    entryFile,
    ignoredFolders,
    alias
  });
  function linkTo(server: Server) {
    return createStdioTransport<RuntimeMessage>({
      input: server.stdout,
      output: server.stdin
    });
  }

  const servers = superviseServer({
    args,
    root,
    isWatched: !FRAMEWORK_DIST.split(path.sep).includes("node_modules"),
    onReplaced: server => connected.runtime?.adopt(linkTo(server)),
    onExit(code) {
      // A new one is started that takes over the running modules: the app, its requests and sockets go on
      console.error(`svelte-hot stopped (exit ${code}): starting another that takes over`);
    }
  });
  const outDir = path.dirname(entryFile);
  const frameworkMoves = watchFrameworkMove({
    folder: outDir,
    runtimeModule: new URL("boot.js", import.meta.url).href,
    onMove() {
      // The host starts the app again on the new copy at once (`waitForEdit`), keeping what is on show meanwhile
      console.error("[hot] the run moved to another copy of the framework: the app starts again on it");
      writeFileSync(path.join(outDir, DEV_FRAMEWORK_MOVED_FILE), "");
      process.exit(0);
    }
  });
  void closing.promise.then(async () => {
    frameworkMoves.close();
    await session.running?.suspend?.();
    session.running?.stop();
    addonWatch?.close();
    devicesWatch.close();
    gpuWatch.close();
    assetsWatch.close();
    servers.stop();
    process.exit(0);
  });
  // The compiler holds nothing, so a rebuild of the framework's own takes effect at the next compile. It is imported at
  // the first compile, not before the link to the runtime is up: Svelte's compiler is the start's largest import.
  const compiler = reloadableOnUse({
    file: path.join(import.meta.dirname, "compiler/compiler.js"),
    make: async module => compilerModule.parse(module).createCompiler(root),
    isWatched: !FRAMEWORK_DIST.split(path.sep).includes("node_modules")
  });
  // The module graph's behavior, the swap and the hot context hold nothing either; the graph's state stays
  const engine = await reloadable({
    file: path.join(import.meta.dirname, "engine/engine.js"),
    make: async module => parseEngine(module),
    isWatched: !FRAMEWORK_DIST.split(path.sep).includes("node_modules")
  });
  const runtime = await connectRuntime({
    root,
    // The compiler is the project's own, so a new installation of it compiles from here on
    onDependencies(packages) {
      if ([...packages].some(folder => folder.endsWith("/node_modules/svelte"))) {
        void compiler.reload();
      }
    },
    engine: () => engine.current(),
    compile: async request => (await compiler.use())(request),
    transport: linkTo(servers.first),
    onClosed() {}
  });
  connected.runtime = runtime;
  keepAliveThroughErrors(runtime.reportBroken);
}
