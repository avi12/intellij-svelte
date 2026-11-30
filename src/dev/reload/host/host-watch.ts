import { existsSync, statSync, watch } from "node:fs";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

import { attachPlugin, sandboxJar, swapClasses, swapPlugin } from "#src/dev/reload/attach.js";
import { withBuildLock } from "#src/dev/reload/build-lock.js";
import { applyLive, describeLiveApply } from "#src/dev/reload/live-apply.js";
import { HOTSWAP_PROPERTY } from "#src/pipeline/host/host-contract.js";
import { GradleTask, HOST_TEMPLATE, runGradle } from "#src/pipeline/host/host-project.js";

import { forcedByText, runChild, whatWentWrong } from "./child-output.ts";
import {
  composedJar,
  loadStampMs,
  moveJarsAside,
  readDescriptor,
  readLiveResources,
  sandboxPluginJars,
  snapshotHost,
  touchJars
} from "./host-files.ts";
import {
  compileErrors,
  createCoalescer,
  liveApplyNotes,
  planReload,
  prepareFailure,
  rebuiltSinceMs,
  ReloadAction,
  waitUntilLoaded
} from "./host-reload.ts";

const SETTLE_MS = 400;
/** The framework's own sources and build, which only a linked (not an installed) package has. */
const FRAMEWORK_SOURCES = fileURLToPath(new URL("../../../../src", import.meta.url));
const FRAMEWORK_BUILD = fileURLToPath(new URL("../../../../scripts/pack/build.ts", import.meta.url));
/** Held by a build of the framework while it writes dist/. */
const FRAMEWORK_LOCK = fileURLToPath(new URL("../../../../.build-lock", import.meta.url));
const LOAD_TIMEOUT_MS = 40_000;
const LOAD_POLL_MS = 250;
const NUDGE_MS = 6000;
const NOT_WATCHED = new Set(["node_modules", ".git", ".idea", "dist", "build", ".gradle", ".kotlin"]);
const MILLISECONDS = 1000;

/**
 * Keeps a running sandbox IDE current with the host project: when the
 * framework's Kotlin host, the plugin's generated files or its resources
 * change, the host project is generated again and, if it differs from what the
 * IDE runs, rebuilt into the sandbox, where the IDE reloads the plugin as a
 * dynamic plugin. A change the IDE cannot take without a restart is reported
 * once, with the reason.
 *
 * @param options - The project folder, the output folder, the host project, the CLI to regenerate with, the IDE,
 *   the Gradle properties of the run and whether an extension point is not dynamic.
 * @returns `stop`, to end the watching.
 */
export function watchHostProject({
  root,
  outDir,
  hostDirectory,
  cli,
  ideHome,
  properties,
  isNonDynamic,
  attachTo
}: {
  root: string;
  outDir: string;
  hostDirectory: string;
  cli: string;
  ideHome: string | undefined;
  properties: Readonly<Record<string, string>>;
  isNonDynamic: (extensionPoint: string) => boolean;
  attachTo?: string | undefined;
}) {
  let running = {
    snapshot: snapshotHost(hostDirectory),
    descriptor: readDescriptor(hostDirectory),
    resources: readLiveResources(hostDirectory)
  };
  let reportedRestart: string | undefined;
  const outFolder = path.basename(path.resolve(root, outDir));

  /** Has the sandbox's host apply the changed files, and prints what it did; false when it did not answer. */
  async function appliedLive({
    exchange,
    changed,
    startedAt,
    descriptors
  }: {
    exchange: string;
    changed: readonly string[];
    startedAt: number;
    descriptors: {
      before: string;
      after: string;
    };
  }) {
    const result = await applyLive({
      exchange,
      changed,
      onWaiting: () => console.log("The IDE applies the edit once its open dialog closes")
    });
    if (result === undefined) {
      return false;
    }

    const { summary, notes, errors } = describeLiveApply({
      result,
      seconds: ((Date.now() - startedAt) / MILLISECONDS).toFixed(1)
    });
    console.log(summary);
    for (const note of [...notes, ...liveApplyNotes(descriptors)]) {
      console.log(`  ${note}`);
    }

    for (const error of errors) {
      console.error(`  ${error}`);
    }

    return true;
  }

  async function reload() {
    const startedAt = Date.now();
    // Preparing reads the framework's dist/, which a build may be writing
    const prepared = await withBuildLock({
      lock: FRAMEWORK_LOCK,
      work: () =>
        runChild({
          args: [
            cli,
            "prepare",
            "--dev",
            "--root",
            root,
            ...(ideHome === undefined ? [] : ["--ide", ideHome]),
            ...(attachTo === undefined ? [] : ["--attach", attachTo])
          ]
        })
    });
    if (prepared.code !== 0) {
      console.error(`Host not regenerated, the IDE keeps the previous one:\n${prepareFailure(prepared.output)}`);
      return;
    }

    const after = {
      snapshot: snapshotHost(hostDirectory),
      descriptor: readDescriptor(hostDirectory),
      resources: readLiveResources(hostDirectory)
    };
    const exchange = properties[HOTSWAP_PROPERTY];
    const plan = planReload({
      before: running.snapshot,
      after: after.snapshot,
      descriptors: {
        before: running.descriptor,
        after: after.descriptor
      },
      isNonDynamic,
      canApply: attachTo === undefined && exchange !== undefined,
      liveResources: new Set([...running.resources, ...after.resources])
    });
    if (plan.action === ReloadAction.NONE) {
      reportedRestart = undefined;
      return;
    }

    if (plan.action === ReloadAction.LIVE) {
      running = after;
      reportedRestart = undefined;
      console.log(`Theme applied live in ${((Date.now() - startedAt) / MILLISECONDS).toFixed(1)} s`);
      return;
    }

    if (plan.action === ReloadAction.RESTART) {
      if (reportedRestart !== plan.reason) {
        reportedRestart = plan.reason;
        console.error(
          `Restart needed: ${plan.reason}. Stop \`dev\` and run it again; the rest of the edits apply live.${forcedByText(plan.forcedBy)}`
        );
      }

      return;
    }

    const isLiveApply = plan.action === ReloadAction.APPLY && exchange !== undefined;
    if (isLiveApply) {
      const isApplied = await appliedLive({
        exchange,
        changed: plan.changed,
        startedAt,
        descriptors: {
          before: running.descriptor,
          after: after.descriptor
        }
      });
      if (isApplied) {
        running = after;
        reportedRestart = undefined;
        return;
      }

      console.log("The running host did not apply the edit; reloading the plugin instead");
    }

    const pluginName = properties["pluginName"];
    const installed =
      pluginName === undefined
        ? undefined
        : sandboxJar({
            hostDirectory,
            pluginName
          });
    const isSwappable = plan.action === ReloadAction.SWAP && attachTo === undefined && exchange !== undefined;
    if (isSwappable && installed !== undefined) {
      let jarOutput = "";
      try {
        await runGradle({
          hostDirectory,
          task: GradleTask.COMPOSED_JAR,
          properties,
          ideHome,
          onOutput: text => (jarOutput += text)
        });
      } catch {
        const errors = compileErrors(jarOutput);
        console.error(
          `Host build failed, the IDE keeps the previous one:\n${errors.length > 0 ? errors.join("\n") : whatWentWrong(jarOutput)}`
        );
        return;
      }

      const built = composedJar(hostDirectory);
      const swapped =
        built === undefined
          ? undefined
          : await swapClasses({
              exchange,
              installed,
              built
            });
      if (swapped !== undefined) {
        console.log(`Host classes swapped in ${((Date.now() - startedAt) / MILLISECONDS).toFixed(1)} s: ${swapped}`);
        // A new class (a generated shim) is defined now, so the contributions that name it can be registered
        const isApplied =
          !plan.isApplied ||
          (await appliedLive({
            exchange,
            changed: plan.changed,
            startedAt,
            descriptors: {
              before: running.descriptor,
              after: after.descriptor
            }
          }));
        if (isApplied) {
          running = after;
          reportedRestart = undefined;
          return;
        }
      }

      console.log("The classes could not be swapped in place; reloading the plugin instead");
    }

    let output = "";
    function build() {
      output = "";
      return runGradle({
        hostDirectory,
        task: GradleTask.PREPARE_SANDBOX,
        properties,
        ideHome,
        onOutput: text => (output += text)
      });
    }
    try {
      try {
        await build();
      } catch (error) {
        // Only the copy into the sandbox failed (the compile before it passed): the IDE holds the old jar.
        const isOtherFailure = !output.includes("Could not copy file") || pluginName === undefined;
        if (isOtherFailure) {
          throw error;
        }

        moveJarsAside({
          hostDirectory,
          pluginName
        });
        await build();
      }
    } catch {
      const errors = compileErrors(output);
      console.error(
        `Host build failed, the IDE keeps the previous one:\n${errors.length > 0 ? errors.join("\n") : whatWentWrong(output)}`
      );
      return;
    }

    const isSameDescriptor = running.descriptor === after.descriptor;
    running = after;
    reportedRestart = undefined;
    console.log(
      `Host rebuilt in ${((Date.now() - startedAt) / MILLISECONDS).toFixed(1)} s${"forcedBy" in plan ? forcedByText(plan.forcedBy) : ""}`
    );

    if (attachTo !== undefined && pluginName !== undefined) {
      const target = {
        hostDirectory,
        pluginName,
        pluginsFolder: attachTo
      };
      // A changed descriptor is read only when the plugin loads.
      const swapped = isSameDescriptor ? await swapPlugin(target) : undefined;
      if (swapped === undefined) {
        attachPlugin(target);
        console.log("Host installed into the running IDE, which reloads the plugin");
      } else {
        console.log(`Host swapped in place: ${swapped}`);
      }

      return;
    }

    // The IDE unloads the old plugin before it loads the new one, which can take long; an edit made meanwhile is
    // queued by the coalescer and built once the IDE holds this version.
    const isLoaded = await waitUntilLoaded({
      readStampMs: () => loadStampMs(hostDirectory),
      // Read before the first nudge, which moves the jars' times.
      sinceMs: rebuiltSinceMs({
        startedAtMs: startedAt,
        jarTimesMs: sandboxPluginJars(hostDirectory).map(jar => statSync(jar).mtimeMs)
      }),
      timeoutMs: LOAD_TIMEOUT_MS,
      intervalMs: LOAD_POLL_MS,
      wait: delay,
      nudge: () => touchJars(hostDirectory),
      nudgeEveryMs: NUDGE_MS
    });
    console.log(isLoaded ? "Host reloaded in the IDE" : "The IDE has not reported the reload yet; carrying on");
  }

  const coalescer = createCoalescer({
    delayMs: SETTLE_MS,
    run: reload
  });
  function isProjectFile(name: string) {
    const parts = name.split(path.sep);
    return parts[0] !== outFolder && !parts.some(part => NOT_WATCHED.has(part));
  }

  // A linked framework is built here, so a plugin never meets a source change its package does not have yet.
  const frameworkBuild = createCoalescer({
    delayMs: SETTLE_MS,
    async run() {
      const built = await runChild({ args: [FRAMEWORK_BUILD] });
      console.log(built.code === 0 ? "Framework rebuilt" : `Framework build failed:\n${built.output}`);
    }
  });
  const watchers = [
    ...(existsSync(FRAMEWORK_BUILD) ? [watch(FRAMEWORK_SOURCES, { recursive: true }, frameworkBuild.trigger)] : []),
    watch(root, { recursive: true }, (_event, name) => name !== null && isProjectFile(name) && coalescer.trigger()),
    watch(path.join(HOST_TEMPLATE, "src"), { recursive: true }, coalescer.trigger)
  ];
  return {
    stop() {
      coalescer.dispose();
      frameworkBuild.dispose();
      for (const watcher of watchers) {
        watcher.close();
      }
    }
  };
}
