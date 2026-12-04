import { spawn } from "node:child_process";
import path from "node:path";

import { STYLESHEETS_FILE, STYLESHEETS_SPECIFIER } from "#src/css/stylesheet/module.js";
import { keepAliveThroughErrors } from "#src/dev/server/keep-alive.js";
import { createCurrentTransport } from "#src/dev/server/live/current-transport.js";
import { createReplayTransport } from "#src/dev/server/replay-transport.js";
import { openDevelopmentSession } from "#src/dev/server/session.js";
import type { Frame } from "#src/messaging/frame.js";
import { watchAddonBuild } from "#src/native-addon/dev-watch.js";
import { bundlerResolve } from "#src/pipeline/bundle/aliases.js";
import { DEV_MANIFEST_ENV, DEV_MANIFEST_FILE, PUBLIC_DIRECTORY, PUBLIC_ENV } from "#src/pipeline/host/host-contract.js";
import { createStdioTransport, reserveStdout } from "#src/transport/stdio.js";

import { serverBinary } from "./binary.ts";
import { createCompiler } from "./compiler.ts";
import type { RuntimeMessage } from "./protocol.ts";
import { connectRuntime } from "./runtime.ts";

// This file is dist/dev/native/host.js: the folder of the framework's own modules, which a contributor rebuilds
// under a run. An installed package's never changes.
const FRAMEWORK_DIST = path.resolve(import.meta.dirname, "..", "..");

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
    ["--module", `${STYLESHEETS_SPECIFIER}=${STYLESHEETS_FILE}`],
    ...(isInstalled ? [] : [["--framework", FRAMEWORK_DIST]]),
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
  addonArtifact
}: {
  root: string;
  entryFile: string;
  ignoredFolders: readonly string[];
  alias?: Readonly<Record<string, string>>;
  addonArtifact?: string;
}) {
  process.env[PUBLIC_ENV] = path.join(root, PUBLIC_DIRECTORY);
  process.env[DEV_MANIFEST_ENV] = path.join(path.dirname(entryFile), DEV_MANIFEST_FILE);
  reserveStdout();
  const addonWatch = addonArtifact === undefined ? undefined : watchAddonBuild({ artifact: addonArtifact });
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
    reload() {}
  });
  const args = serverArguments({
    root,
    entryFile,
    ignoredFolders,
    alias
  });
  const server = spawn(serverBinary(), args, {
    cwd: root,
    stdio: ["pipe", "pipe", "inherit"]
  });
  server.on("error", error => console.error(`svelte-hot did not start: ${error.message}`));
  // A write after the server has gone fails here; its exit is what gets reported.
  server.stdin.on("error", () => {});
  server.on("exit", code => {
    console.error(`svelte-hot stopped (exit ${code}): edits no longer show; run \`intellij-svelte dev\` again`);
  });
  void closing.promise.then(() => {
    session.running?.stop();
    addonWatch?.close();
    server.removeAllListeners("exit");
    // The end of its input is what ends the server.
    server.stdin.end();
    process.exit(0);
  });
  const runtime = await connectRuntime({
    compile: await createCompiler(root),
    transport: createStdioTransport<RuntimeMessage>({
      input: server.stdout,
      output: server.stdin
    }),
    onClosed() {}
  });
  connected.runtime = runtime;
  keepAliveThroughErrors(runtime.reportBroken);
}
