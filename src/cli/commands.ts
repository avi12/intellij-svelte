// The commands that run to an end: `create`, `metadata`, `prepare`, `build`, `sign`, `publish`, and the preparing the native dev loop asks for.

import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";

import { z } from "zod";

import { WORKSPACE } from "#src/dev/native/processes/binary.js";
import { hotswapAgent } from "#src/dev/native/processes/hotswap-agent.js";
import { withBuildLock } from "#src/dev/reload/build-lock.js";
import { runMetadataCommand } from "#src/metadata/command.js";
import { IDE_HOME_VARIABLE, ideBuild, loadCachedModel } from "#src/metadata/loader.js";
import { fetchBinaries } from "#src/native-addon/building/prebuilt.js";
import { obtainIdeHome, tryResolveIdeHome } from "#src/pipeline/environment/ide-home.js";
import { startWithHotswapAgent, userPluginsFolder } from "#src/pipeline/environment/ide-plugins.js";
import { testIdeFolder } from "#src/pipeline/environment/test-ide.js";
import {
  HOTSWAP_AGENT_PROPERTY,
  HOTSWAP_PROPERTY,
  OPEN_SURFACE_PROPERTY,
  TEST_IDE_PROPERTY
} from "#src/pipeline/host/host-contract.js";
import { GradleTask, runGradle } from "#src/pipeline/host/host-project.js";
import { prepareUnlessUnchanged } from "#src/pipeline/skip/skip-prepare.js";
import { developmentProperties } from "#src/toolchain/host-project.js";

import { type Arguments, Command, USAGE } from "./arguments.ts";
import { createProject } from "./create.ts";
import { devIdeArguments, devTarget, DevTargetKind } from "./dev/dev-project.ts";
import { writeDevReport } from "./dev/dev-report.ts";

/** Held by a build of the framework while it writes dist/, which preparing reads. */
const FRAMEWORK_LOCK = fileURLToPath(new URL("../../.build-lock", import.meta.url));

/** Lets the entrypoints import .svelte files. Loaded on the first need: Vite, behind it, is the largest import there is. */
async function registerSvelteHooks() {
  const { svelteHooks } = await import("#src/vite/loader.js");
  registerHooks(svelteHooks());
}

/** The extension points (`com.intellij.toolWindow`) that are not dynamic, from the IDE's cached model; none when there is none. */
function nonDynamicPoints(ideHome: string | undefined) {
  const model = ideHome === undefined ? undefined : loadCachedModel(ideBuild(ideHome));
  return model?.extensionPoints.filter(point => !point.isDynamic).map(point => point.name) ?? [];
}

/**
 * Ends a one-shot command when its output is out: an entrypoint read for its options may have left a timer or a
 * socket that would keep the process alive for good.
 */
function exitOnceWritten() {
  process.stdout.write("", () => process.stderr.write("", () => process.exit()));
}

const RENAMED_VERBS: Readonly<Partial<Record<string, string>>> = {
  [Command.CREATE]: Command.INIT,
  [Command.PUBLISH]: Command.SUBMIT
};

// What each command hands to Gradle once the project is prepared; the others stop after preparing
const GRADLE_TASKS: Readonly<Partial<Record<string, GradleTask>>> = {
  [Command.BUILD]: GradleTask.PREPARE_SANDBOX,
  [Command.ZIP]: GradleTask.BUILD_PLUGIN,
  [Command.CHECK]: GradleTask.VERIFY_PLUGIN
};

// A zip or a check is of the plugin as it ships, minified
const MINIFIED_COMMANDS: ReadonlySet<string> = new Set([Command.BUILD, Command.ZIP, Command.CHECK]);

function create(folder: string | undefined) {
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
}

/** Runs a command line other than the dev loop's own. */
export async function runCommand({ values, positionals }: Arguments) {
  const command = z.enum(Command).safeParse(positionals[0]);
  if (!command.success) {
    console.error(USAGE);
    process.exitCode = 1;
    return;
  }

  // The verbs of before the rename run as the new ones, and say so
  const name = RENAMED_VERBS[command.data] ?? command.data;
  if (name !== command.data) {
    console.warn(`intellij-svelte ${command.data}: renamed \`${name}\``);
  }

  if (name === Command.INIT) {
    create(positionals[1]);
    return;
  }

  if (name === Command.FETCH) {
    const folders = fetchBinaries({
      workspace: WORKSPACE,
      targets: values.target ?? []
    });
    console.log(
      folders.length === 0
        ? "a clone of intellij-svelte builds its dev servers with cargo: nothing to fetch"
        : folders.join("\n")
    );
    return;
  }

  if (name === Command.METADATA) {
    await runMetadataCommand({ ide: values.ide });
    return;
  }

  const isRelease = name === Command.SIGN || name === Command.SUBMIT;
  if (isRelease) {
    // The config imports the package, as it does for a build.
    await registerSvelteHooks();
    const { runRelease } = await import("./release/release.ts");
    await runRelease({
      command: name,
      values
    });
    exitOnceWritten();
    return;
  }

  if (name === Command.TEST) {
    // The config and the test files import .svelte files, as for a build
    await registerSvelteHooks();
    const { runIdeTests } = await import("./test/ide-tests.ts");
    await runIdeTests(values);
    exitOnceWritten();
    return;
  }

  // Building and running need an IDE: --ide, the variable, the best one installed, or else the pinned one fetched. A prepare may go without.
  const ide = name === Command.PREPARE ? tryResolveIdeHome(values.ide) : await obtainIdeHome({ flag: values.ide });
  if (ide !== undefined) {
    // Extension entrypoints are checked against this IDE's metadata model, which reads the variable.
    process.env[IDE_HOME_VARIABLE] = ide.home;
    console.log(`Using ${ide.name} ${ide.buildNumber} at ${ide.home}`);
  }

  // Decided before anything is prepared, so an IDE whose plugins folder is not found fails at once.
  const isDevRun = name === Command.DEV && ide !== undefined;
  const target = isDevRun
    ? devTarget({
        attach: values.attach,
        isSandbox: values.sandbox,
        findPluginsFolder: () => userPluginsFolder({ ideHome: ide.home })
      })
    : undefined;
  const ownFolder = target?.kind === DevTargetKind.ATTACHED ? target.pluginsFolder : undefined;
  // The dev loop's `prepare --dev` is told the folder with --attach.
  const attachTo = isDevRun ? ownFolder : values.attach;

  const isDevelopment = name === Command.DEV || values.dev;
  async function prepare() {
    // Imported here, so a prepare that is skipped never loads the bundler and the descriptor code
    // The entrypoints are loaded to read their options, and they import .svelte files.
    await registerSvelteHooks();
    const { prepareProject } = await import("#src/pipeline/project.js");
    return prepareProject({
      root: values.root,
      isMinified: MINIFIED_COMMANDS.has(name),
      isDevelopment,
      isPrebuilt: !values.dev
    });
  }

  // The dev loop's regeneration waits for a build of a linked framework to be through
  const isRegeneration = values.dev && values.report !== undefined;
  const prepared = isRegeneration
    ? await withBuildLock({
        lock: FRAMEWORK_LOCK,
        work: () =>
          prepareUnlessUnchanged({
            root: values.root,
            // The report's file names where the answer goes, not what it is
            flags: {
              command: name,
              ...values,
              report: undefined
            },
            ide:
              ide === undefined
                ? undefined
                : {
                    home: ide.home,
                    build: ide.buildNumber
                  },
            prepare,
            readNonDynamicPoints: () => nonDynamicPoints(ide?.home)
          })
      })
    : {
        project: await prepare(),
        nonDynamicPoints: undefined
      };
  const { project } = prepared;
  const { hostDirectory, properties, devOpenHint } = project;
  const isSandboxRun = target?.kind === DevTargetKind.SANDBOX && ide !== undefined;
  const testIde = isSandboxRun ? testIdeFolder({ ideHome: ide.home }) : undefined;
  const development = isDevelopment ? developmentProperties(hostDirectory) : undefined;
  const agent =
    development === undefined
      ? undefined
      : hotswapAgent({
          exchange: development[HOTSWAP_PROPERTY]
        });
  // The own IDE, not a folder --attach names, is started with the agent by its VM options
  const isOwnIde = ownFolder !== undefined && values.attach === undefined;
  if (isOwnIde && agent !== undefined && ide !== undefined) {
    const vmOptions = startWithHotswapAgent({
      ideHome: ide.home,
      pluginsFolder: ownFolder,
      pluginName: properties.pluginName,
      agent
    });
    if (vmOptions.isChanged) {
      console.log(`${vmOptions.file} now loads the hot-swap agent: it takes effect at your IDE's next start`);
    }
  }

  const gradleProperties = {
    ...properties,
    ...(ide !== undefined && {
      ideHome: ide.home
    }),
    ...(isDevelopment && {
      // Only marks a development run: the tool window to show is read from the loaded descriptor, so an edit applies.
      [OPEN_SURFACE_PROPERTY]: devOpenHint ?? "",
      ...development,
      ...(agent !== undefined && {
        [HOTSWAP_AGENT_PROPERTY]: agent
      }),
      ...(testIde !== undefined && {
        [TEST_IDE_PROPERTY]: testIde
      })
    })
  };
  if (values.report !== undefined) {
    writeDevReport({
      file: values.report,
      prepared: {
        project,
        root: values.root,
        properties: gradleProperties,
        ideHome: ide?.home,
        pluginsFolder: attachTo,
        testIde,
        ideArguments: target?.kind === DevTargetKind.SANDBOX ? devIdeArguments(values) : [],
        nonDynamicPoints: prepared.nonDynamicPoints ?? nonDynamicPoints(ide?.home)
      }
    });
  }

  const task = GRADLE_TASKS[name];
  if (task !== undefined) {
    await runGradle({
      hostDirectory,
      task,
      properties: gradleProperties,
      ideHome: ide?.home
    });
  }

  exitOnceWritten();
}
