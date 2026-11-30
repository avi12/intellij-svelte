#!/usr/bin/env node
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { z } from "zod";

import { attachPlugin } from "#src/dev/reload/attach.js";
import { watchHostProject } from "#src/dev/reload/host/host-watch.js";
import { isNodeError } from "#src/lib/errors.js";
import { runMetadataCommand } from "#src/metadata/command.js";
import { IDE_HOME_VARIABLE, ideBuild, loadCachedModel } from "#src/metadata/loader.js";
import { resolveIdeHome, tryResolveIdeHome } from "#src/pipeline/environment/ide-home.js";
import { HOTSWAP_PROPERTY, OPEN_SURFACE_PROPERTY, RESOURCES_PROPERTY } from "#src/pipeline/host/host-contract.js";
import { GradleTask, runGradle } from "#src/pipeline/host/host-project.js";
import { prepareProject } from "#src/pipeline/project.js";
import { svelteHooks } from "#src/vite/loader.js";

import { createProject } from "./create.ts";
import { devIdeArguments } from "./dev-project.ts";

/** What the CLI does: each command prepares the host project, and all but `prepare` hand it to Gradle. */
const Command = {
  CREATE: "create",
  PREPARE: "prepare",
  BUILD: "build",
  DEV: "dev",
  METADATA: "metadata"
} as const;

const GRADLE_TASKS = {
  [Command.BUILD]: GradleTask.BUILD_PLUGIN,
  [Command.DEV]: GradleTask.RUN_IDE
} as const;
const USAGE = [
  "intellij-svelte create <name>   a new plugin in ./<name>, then `cd <name>` and install",
  "intellij-svelte --help          this text",
  "intellij-svelte <command> [--root <folder>] [--ide <IDE folder>]",
  "  dev      run a sandbox IDE with the plugin; edits to its source show without a restart",
  "           --attach <plugins folder>: instead of a sandbox, keep your own IDE's copy current",
  "           --open <project folder>: the project the sandbox opens, instead of the plugin's own folder",
  "  build    build the plugin zip (in <outDir>/host/build/distributions)",
  "  prepare  only generate the host project and the bundle",
  "  metadata read the IDE's extension points and types into its model, and print the census",
  "The IDE to build against and run is found for you (WebStorm or IntelliJ IDEA, newest); pin one with --ide or INTELLIJ_SVELTE_IDE_HOME"
].join("\n");

/** Whether an extension point (`com.intellij.toolWindow`) is not dynamic, from the IDE's cached model; nothing is when there is none. */
function nonDynamicPoints(ideHome: string | undefined) {
  const model = ideHome === undefined ? undefined : loadCachedModel(ideBuild(ideHome));
  const names = new Set(model?.extensionPoints.filter(point => !point.isDynamic).map(point => point.name));
  return (extensionPoint: string) => names.has(extensionPoint);
}

/**
 * Ends a one-shot command when its output is out: an entrypoint read for its options may have left a timer or a
 * socket that would keep the process alive for good.
 */
function exitOnceWritten() {
  process.stdout.write("", () => process.stderr.write("", () => process.exit()));
}

/** The start of the `code` `parseArgs` throws with for an option it does not know or a value it lacks. */
const ARGUMENT_ERROR = "ERR_PARSE_ARGS_";

/** The command line, or nothing after printing what was wrong with it and the usage. */
function readArguments() {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        help: {
          type: "boolean",
          short: "h",
          default: false
        },
        root: {
          type: "string",
          default: process.cwd()
        },
        ide: {
          type: "string"
        },
        // The plugins folder of the developer's own IDE, for `dev` without a sandbox.
        attach: {
          type: "string"
        },
        // The project the sandbox of `dev` opens, to try the plugin on.
        open: {
          type: "string"
        },
        // What `dev` runs `prepare` with to generate the host again: the plugin runs from source, no bundle is written.
        dev: {
          type: "boolean",
          default: false
        }
      }
    });
  } catch (error) {
    const isArgumentError = isNodeError(error) && error.code.startsWith(ARGUMENT_ERROR);
    if (!isArgumentError) {
      throw error;
    }

    console.error(`${error.message}\n\n${USAGE}`);
    process.exitCode = 1;
    return undefined;
  }
}

async function main() {
  const parsed = readArguments();
  if (parsed === undefined) {
    return;
  }

  const { values, positionals } = parsed;
  if (values.help || positionals[0] === "help") {
    console.log(USAGE);
    return;
  }

  const command = z.enum(Command).safeParse(positionals[0]);
  if (!command.success) {
    console.error(USAGE);
    process.exitCode = 1;
    return;
  }

  const name = command.data;
  if (name === Command.CREATE) {
    const folder = positionals[1];
    if (folder === undefined) {
      console.error(USAGE);
      process.exitCode = 1;
      return;
    }

    const target = createProject({
      directory: process.cwd(),
      name: folder
    });
    console.log(
      `Created ${target}

  cd ${folder}
  bun install
  bun run dev`
    );
    return;
  }

  if (name === Command.METADATA) {
    await runMetadataCommand({ ide: values.ide });
    return;
  }

  // Building and running need an IDE: --ide, the variable, or the best one installed. A prepare may go without.
  const ide = name === Command.PREPARE ? tryResolveIdeHome(values.ide) : resolveIdeHome({ flag: values.ide });
  if (ide !== undefined) {
    // Extension entrypoints are checked against this IDE's metadata model, which reads the variable.
    process.env[IDE_HOME_VARIABLE] = ide.home;
    console.log(`Using ${ide.name} ${ide.buildNumber} at ${ide.home}`);
  }

  // The entrypoints are loaded to read their options, and they import .svelte files.
  registerHooks(svelteHooks());
  const isDevelopment = name === Command.DEV || values.dev;
  const { hostDirectory, outDir, properties, devOpenHint } = await prepareProject({
    root: values.root,
    isMinified: name === Command.BUILD,
    isDevelopment,
    // A sandbox's host registers the contributions itself, so an edit applies live; an IDE attached to does not
    isLiveDescriptor: isDevelopment && values.attach === undefined
  });
  if (name === Command.PREPARE) {
    exitOnceWritten();
    return;
  }

  const gradleProperties = {
    ...properties,
    ...(ide !== undefined && {
      ideHome: ide.home
    }),
    ...(isDevelopment && {
      // Only marks a development run: the tool window to show is read from the loaded descriptor, so an edit applies.
      [OPEN_SURFACE_PROPERTY]: devOpenHint ?? "",
      [RESOURCES_PROPERTY]: path.join(hostDirectory, "src", "main", "resources"),
      [HOTSWAP_PROPERTY]: path.join(hostDirectory, ".intellijPlatform", "hotswap")
    })
  };
  const watching = isDevelopment
    ? watchHostProject({
        root: values.root,
        outDir,
        hostDirectory,
        cli: fileURLToPath(import.meta.url),
        ideHome: ide?.home,
        properties: gradleProperties,
        isNonDynamic: nonDynamicPoints(ide?.home),
        attachTo: values.attach
      })
    : undefined;
  if (isDevelopment && values.attach !== undefined) {
    await runGradle({
      hostDirectory,
      task: GradleTask.PREPARE_SANDBOX,
      properties: gradleProperties,
      ideHome: ide?.home
    });
    const pluginName = z.string().parse(gradleProperties["pluginName"]);
    const target = attachPlugin({
      hostDirectory,
      pluginName,
      pluginsFolder: values.attach
    });
    // The watchers keep this process alive until it is stopped.
    console.log(`Installed into ${target}; watching for changes`);
    return;
  }

  try {
    await runGradle({
      hostDirectory,
      task: GRADLE_TASKS[name],
      ideArguments: isDevelopment ? devIdeArguments(values) : [],
      properties: gradleProperties,
      ideHome: ide?.home
    });
  } finally {
    watching?.stop();
  }

  if (name === Command.BUILD) {
    exitOnceWritten();
  }
}

await main();
