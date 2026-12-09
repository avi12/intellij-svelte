import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { constants, getPriority } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { NodePlatform } from "#src/lib/node-platform.js";
import { type Declared, writeDeclared } from "#src/manifest/plan.js";
import { gradleJavaHome } from "#src/pipeline/environment/java-home.js";
import type { HostFile } from "#src/pipeline/kinds/definition.js";
import { PROTOCOL_VERSION } from "#src/protocol/names/message-type.js";

import { HOST_PROPERTIES_FILE, PLUGIN_XML_FILE, USER_CODE_FOLDER } from "./host-contract.ts";
import { namespacedText, namespaceHost } from "./namespace.ts";
import { renderProperties } from "./properties-file.ts";

/** The Kotlin host the package ships; when the package is linked, the live source a contributor edits. */
export const HOST_TEMPLATE = fileURLToPath(new URL("../../../host", import.meta.url));
/** The JVM tool that reads class files into a metadata model. */
export const DUMPER_PROJECT = fileURLToPath(new URL("../../../tooling/metadata", import.meta.url));
const SOURCES = "src";
const SPLIT_BUILD = "split";
const RESOURCES = path.join(SOURCES, "main", "resources");
const SKIPPED_FOLDERS: ReadonlySet<string> = new Set(["build", ".gradle", ".kotlin", "app"]);
/** The Gradle wrapper of the host project, as the running platform names it. */
export const GRADLE_WRAPPER = process.platform === NodePlatform.WINDOWS ? "gradlew.bat" : "gradlew";

/** The Gradle tasks the CLI runs; the dev loop (`tooling/crates/host-hot`) runs its own. */
export const GradleTask = {
  BUILD_PLUGIN: "buildPlugin",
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

/** Whether the host project holds `source` as it would be written: in the plugin's package, once it has an id. */
function isSameFile({ source, destination, pluginId }: { source: string; destination: string; pluginId?: string }) {
  // One question of the file system for each side: a host has hundreds of files, and each question is felt on Windows
  const found = statSync(destination, { throwIfNoEntry: false });
  if (found === undefined || found.isDirectory()) {
    return false;
  }

  const wanted = readFileSync(source);
  const held = readFileSync(destination);
  const isCopy = wanted.equals(held);
  const isMoved = !isCopy && pluginId !== undefined;
  return (
    isCopy ||
    (isMoved &&
      held.toString() ===
        namespacedText({
          file: source,
          text: wanted.toString(),
          pluginId
        }))
  );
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
 * Copies the Kotlin host the package ships over a host project.
 *
 * @example
 * copyHostTemplate({ hostDirectory: ".intellij-svelte/host", isBuildOnly: true });
 *
 * @param options - The host project, whether only the build's own files are wanted, without the host's sources, and
 *   the plugin whose package the project's files are already in.
 */
export function copyHostTemplate({
  hostDirectory,
  isBuildOnly = false,
  pluginId
}: {
  hostDirectory: string;
  isBuildOnly?: boolean;
  pluginId?: string;
}) {
  cpSync(HOST_TEMPLATE, hostDirectory, {
    recursive: true,
    // A file the running Gradle holds open (its wrapper jar) cannot be replaced on Windows, and need not be when it is the same.
    filter: (source, destination) =>
      !SKIPPED_FOLDERS.has(path.basename(source)) &&
      !(isBuildOnly && path.basename(source) === SOURCES) &&
      !isSameFile({
        source,
        destination,
        ...(pluginId !== undefined && {
          pluginId
        })
      })
  });
}

/**
 * Removes what the template does not have under `folder`: generated files, which are written again, and sources of an
 * earlier host. Gradle's own folders in `src/split`, a build of its own, and the plugin's Java code, which
 * `buildUserCode` wrote, stay.
 */
function removeStale({ hostDirectory, folder }: { hostDirectory: string; folder: string }) {
  const target = path.join(hostDirectory, folder);
  if (!existsSync(target)) {
    return;
  }

  const ofTemplate = new Set(readdirSync(path.join(HOST_TEMPLATE, folder)));
  const isSplit = folder.startsWith(path.join(SOURCES, SPLIT_BUILD));
  for (const entry of readdirSync(target, { withFileTypes: true })) {
    const relative = path.join(folder, entry.name);
    const isKept = relative === path.normalize(USER_CODE_FOLDER) || (isSplit && SKIPPED_FOLDERS.has(entry.name));
    if (isKept) {
      continue;
    }

    if (!ofTemplate.has(entry.name)) {
      rmSync(path.join(hostDirectory, relative), {
        recursive: true,
        force: true
      });
    } else if (entry.isDirectory()) {
      removeStale({
        hostDirectory,
        folder: relative
      });
    }
  }
}

/**
 * Copies the Kotlin host the package ships into the project's output folder
 * and writes what makes it this plugin: the descriptor, the host's properties,
 * the planned files and a package of its own. The plugin author never opens it.
 *
 * @param options - Where the host goes, the plugin's id, the descriptor text, what the host reads from its
 *   properties, the files the entrypoint kinds add (with the project folder the copied ones are relative to) and
 *   what the config declares.
 */
export function writeHostProject({
  hostDirectory,
  pluginId,
  pluginXml,
  properties,
  root,
  files,
  declared
}: {
  hostDirectory: string;
  pluginId: string;
  pluginXml: string;
  properties: Readonly<Record<string, string>>;
  root: string;
  files: Readonly<Record<string, HostFile>>;
  declared: Declared;
}) {
  // Before anything is touched, so a host the plugin could not talk to leaves the previous one standing
  assertProtocolPair(HOST_TEMPLATE);
  // A source the host no longer has must not stay from an earlier copy; the ones it still has are left in place, so
  // that a regeneration writes only what changed
  removeStale({
    hostDirectory,
    folder: SOURCES
  });
  copyHostTemplate({
    hostDirectory,
    pluginId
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

  writeDeclared({
    hostDirectory,
    declared
  });
  // Last, so that it covers every file written above
  namespaceHost({
    hostDirectory,
    pluginId
  });
}

/** The host's side of the protocol version, under the host folder. */
const HOST_PROTOCOL_FILE = "src/main/kotlin/com/avi12/intellijsvelte/wire/MessageType.kt";
const HOST_PROTOCOL_VERSION = /const val PROTOCOL_VERSION = (?<version>\d+)/u;

/** The error for a host and a package that would not understand each other. */
class ProtocolPairError extends Error {
  override readonly name: string = "ProtocolPairError";
}

/**
 * Refuses a Kotlin host that speaks another protocol version than this package's built code: a linked package whose
 * `dist` is older or newer than its `host/` would install a plugin that fails as it starts.
 *
 * @param template - The host the package ships.
 * @throws {Error} When the two versions differ.
 * @example
 *   assertProtocolPair(HOST_TEMPLATE);
 */
export function assertProtocolPair(template: string) {
  const file = path.join(template, HOST_PROTOCOL_FILE);
  const found = HOST_PROTOCOL_VERSION.exec(readFileSync(file, "utf8"))?.groups?.["version"];
  const isSame = found === String(PROTOCOL_VERSION);
  if (!isSame) {
    throw new ProtocolPairError(
      `${file} speaks protocol version ${found ?? "(none)"}, but the built intellij-svelte (dist) speaks ` +
        `${PROTOCOL_VERSION}. Run \`bun install && bun run build\` in ${path.dirname(template)}.`
    );
  }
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
  /** The IDE built against, whose own Java runs Gradle when `JAVA_HOME` is missing or too old. */
  ideHome: string | undefined;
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
