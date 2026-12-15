import { spawn } from "node:child_process";
import { constants, getPriority } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { NodePlatform } from "#src/lib/node-platform.js";
import { gradleJavaHome } from "#src/pipeline/environment/java-home.js";

/** The Kotlin host the package ships; when the package is linked, the live source a contributor edits. */
export const HOST_TEMPLATE = fileURLToPath(new URL("../../../host", import.meta.url));
/** The JVM tool that reads class files into a metadata model. */
export const DUMPER_PROJECT = fileURLToPath(new URL("../../../tooling/metadata", import.meta.url));
/** The Gradle wrapper of the host project, as the running platform names it. */
export const GRADLE_WRAPPER = process.platform === NodePlatform.WINDOWS ? "gradlew.bat" : "gradlew";

/** The Gradle tasks the CLI runs; the dev loop (`tooling/crates/host-hot`) runs its own. */
export const GradleTask = {
  BUILD_PLUGIN: "buildPlugin",
  /** Puts the plugin as the IDE would load it in the sandbox folder, with no zip: what `build` runs. */
  PREPARE_SANDBOX: "prepareSandbox",
  /** Checks the plugin against the IDEs it says it supports: what `check` runs. */
  VERIFY_PLUGIN: "verifyPlugin",
  /** The IDE with the plugin, until it closes: how `test` runs the tests. */
  RUN_IDE: "runIde",
  /** Compiles and resolves the plugin's own Java code. */
  USER_CLASS_PATH: "userClassPath",
  /** The `application` plugin's task: how the metadata dumper in `tooling/metadata` is run. */
  RUN: "run"
} as const;

/** One of `GradleTask`'s values. */
export type GradleTask = (typeof GradleTask)[keyof typeof GradleTask];

/** The error for a Gradle run that did not succeed. */
class GradleError extends Error {
  override readonly name: string = "GradleError";
}

/** A run that gave up priority asks the same of Gradle's daemon, which would not inherit it from a daemon already up. */
function priorityFlags() {
  const isBelowNormal = getPriority() > constants.priority.PRIORITY_NORMAL;
  return isBelowNormal ? ["--priority=low"] : [];
}

/**
 * Runs a task of the host project with its own Gradle wrapper, output passed
 * through.
 *
 * @param options - The host folder, the task and the project properties (`-Pname=value`).
 * @returns A promise that rejects with `GradleError` when Gradle exits with an error.
 */
export function runGradle({
  hostDirectory,
  task,
  properties,
  ideHome,
  taskArguments = []
}: {
  hostDirectory: string;
  task: GradleTask;
  /** Options of the task itself, each quoted for the shell. */
  taskArguments?: readonly string[];
  properties: Readonly<Record<string, string>>;
  /** The IDE built against, whose own Java runs Gradle, so every build of it shares one Gradle daemon. */
  ideHome: string | undefined;
}) {
  const flags = Object.entries(properties).map(([name, value]) => `"-P${name}=${value}"`);
  const javaHome = gradleJavaHome({ ideHome });
  const { promise, resolve, reject } = Promise.withResolvers<undefined>();
  // The wrapper is a batch file on Windows, which only a shell can start; the quotes keep a path with spaces whole.
  // Elsewhere through `sh`, since a wrapper copied out of a package may have lost its executable bit.
  const wrapper = `"${path.join(hostDirectory, GRADLE_WRAPPER)}"`;
  const gradle = spawn(
    process.platform === NodePlatform.WINDOWS ? wrapper : `sh ${wrapper}`,
    [task, ...taskArguments, ...priorityFlags(), ...flags],
    {
      cwd: hostDirectory,
      env:
        javaHome === undefined
          ? process.env
          : {
              ...process.env,
              JAVA_HOME: javaHome
            },
      stdio: "inherit",
      shell: true
    }
  );
  gradle.on("error", reject);
  gradle.on("exit", code =>
    code === 0 ? resolve(undefined) : reject(new GradleError(`gradle ${task} exited with ${code}`))
  );
  return promise;
}
