import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { gradleJavaHome } from "#src/pipeline/environment/java-home.js";
import type { HostFile } from "#src/pipeline/kinds/definition.js";

import { HOST_PROPERTIES_FILE, PLUGIN_XML_FILE } from "./host-contract.ts";
import { renderProperties } from "./properties-file.ts";

/** The Kotlin host the package ships; when the package is linked, the live source a contributor edits. */
export const HOST_TEMPLATE = fileURLToPath(new URL("../../../host", import.meta.url));
const SOURCES = "src";
const RESOURCES = path.join(SOURCES, "main", "resources");
const SKIPPED_FOLDERS: ReadonlySet<string> = new Set(["build", ".gradle", ".kotlin", "app"]);
const GRADLE_WRAPPER = process.platform === "win32" ? "gradlew.bat" : "gradlew";

/** The Gradle tasks of the host project the CLI runs. */
export const GradleTask = {
  BUILD_PLUGIN: "buildPlugin",
  RUN_IDE: "runIde",
  /** Rebuilds the plugin into the sandbox: a running IDE reloads it as a dynamic plugin. */
  PREPARE_SANDBOX: "prepareSandbox_runIde",
  /** Builds the plugin's jar alone, into `build/libs`, without touching the sandbox the IDE runs. */
  COMPOSED_JAR: "composedJar",
  /** The `application` plugin's task: how the metadata dumper in `tools/metadata` is run. */
  RUN: "run"
} as const;

/** One of `GradleTask`'s values. */
export type GradleTask = (typeof GradleTask)[keyof typeof GradleTask];

/** The error for a Gradle run that did not succeed. */
class GradleError extends Error {
  override readonly name: string = "GradleError";
}

function isSameFile({ source, destination }: { source: string; destination: string }) {
  const isNew = !existsSync(destination);
  const isDirectory = !isNew && statSync(source).isDirectory();
  if (isNew || isDirectory) {
    return false;
  }

  return readFileSync(source).equals(readFileSync(destination));
}

function writeHostFile({ target, file, root }: { target: string; file: HostFile; root: string }) {
  mkdirSync(path.dirname(target), { recursive: true });

  if ("content" in file) {
    writeFileSync(target, file.content);
    return;
  }

  const source = path.resolve(root, file.copyFrom);
  const isMissingAndOptional = !existsSync(source) && file.isOptional;
  if (isMissingAndOptional) {
    return;
  }

  if (!existsSync(source)) {
    throw new Error(
      `${file.namedBy}: there is no file "${file.copyFrom}" in ${path.resolve(root)}. Paths are relative to the project folder.`
    );
  }

  cpSync(source, target);
}

/**
 * Copies the Kotlin host the package ships into the project's output folder
 * and writes the two files that make it this plugin: the descriptor and the
 * host's properties. The plugin author never opens it.
 *
 * @param options - Where the host goes, the descriptor text, what the host reads from its properties, and the
 *   files the entrypoint kinds add (with the project folder the copied ones are relative to).
 */
export function writeHostProject({
  hostDirectory,
  pluginXml,
  properties,
  root,
  files
}: {
  hostDirectory: string;
  pluginXml: string;
  properties: Readonly<Record<string, string>>;
  root: string;
  files: Readonly<Record<string, HostFile>>;
}) {
  // A source the host no longer has must not stay from an earlier copy; Gradle's own folders are kept.
  rmSync(path.join(hostDirectory, SOURCES), {
    recursive: true,
    force: true
  });
  cpSync(HOST_TEMPLATE, hostDirectory, {
    recursive: true,
    // A file the running Gradle holds open (its wrapper jar) cannot be replaced on Windows, and need not be when it is the same.
    filter: (source, destination) =>
      !SKIPPED_FOLDERS.has(path.basename(source)) &&
      !isSameFile({
        source,
        destination
      })
  });
  const descriptor = path.join(hostDirectory, RESOURCES, PLUGIN_XML_FILE);
  mkdirSync(path.dirname(descriptor), { recursive: true });
  writeFileSync(descriptor, pluginXml);
  writeFileSync(path.join(hostDirectory, RESOURCES, HOST_PROPERTIES_FILE), renderProperties(properties));
  for (const [relativePath, file] of Object.entries(files)) {
    writeHostFile({
      target: path.join(hostDirectory, relativePath),
      file,
      root
    });
  }
}

/**
 * Runs a task of the host project with its own Gradle wrapper, output passed
 * through.
 *
 * @param options - The host folder, the task, the project properties (`-Pname=value`), what the IDE is started with
 *   and, to read the output instead of printing it, where it goes.
 * @returns A promise that rejects with `GradleError` when Gradle exits with an error.
 */
export function runGradle({
  hostDirectory,
  task,
  properties,
  ideHome,
  ideArguments = [],
  onOutput
}: {
  hostDirectory: string;
  task: GradleTask;
  properties: Readonly<Record<string, string>>;
  /** The IDE built against, whose own Java runs Gradle when `JAVA_HOME` is missing or too old. */
  ideHome: string | undefined;
  ideArguments?: readonly string[];
  /** Takes Gradle's output instead of passing it through, so a caller can read the errors out of it. */
  onOutput?: (text: string) => void;
}) {
  const flags = Object.entries(properties).map(([name, value]) => `"-P${name}=${value}"`);
  const javaHome = gradleJavaHome({
    javaHome: process.env["JAVA_HOME"],
    ideHome
  });
  const { promise, resolve, reject } = Promise.withResolvers<undefined>();
  // The wrapper is a batch file on Windows, which only a shell can start; the quotes keep a path with spaces whole.
  const gradle = spawn(
    `"${path.join(hostDirectory, GRADLE_WRAPPER)}"`,
    [task, ...flags, ...ideArguments.map(argument => `--args="${argument}"`)],
    {
      cwd: hostDirectory,
      env:
        javaHome === undefined
          ? process.env
          : {
              ...process.env,
              JAVA_HOME: javaHome
            },
      stdio: onOutput === undefined ? "inherit" : ["ignore", "pipe", "pipe"],
      shell: true
    }
  );
  gradle.stdout?.on("data", (chunk: Buffer) => onOutput?.(chunk.toString()));
  gradle.stderr?.on("data", (chunk: Buffer) => onOutput?.(chunk.toString()));
  gradle.on("error", reject);
  gradle.on("exit", code =>
    code === 0 ? resolve(undefined) : reject(new GradleError(`gradle ${task} exited with ${code}`))
  );
  return promise;
}
