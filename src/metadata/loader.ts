import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

import { z } from "zod";

import { DUMPER_PROJECT, GradleTask, runGradle } from "#src/pipeline/host/host-project.js";

import { BUILD_SEPARATOR, mergeModels } from "./merge.ts";
import { MODEL_SCHEMA_VERSION, modelSchema } from "./model.ts";

const CACHE_DIRECTORY = path.join(homedir(), ".intellij-svelte", "models");
const BUILD_FILE = "build.txt";
const earlierModelSchema = modelSchema.extend({
  schemaVersion: z.literal(1).transform(() => MODEL_SCHEMA_VERSION),
  classes: modelSchema.shape.classes.default({})
});

/** The environment variable that names the IDE folder when no `--ide` flag does. */
export const IDE_HOME_VARIABLE = "INTELLIJ_SVELTE_IDE_HOME";

/**
 * The build number of an IDE, which names its model in the cache.
 *
 * @param ideHome - The IDE folder, the one that holds `bin` and `lib`.
 * @returns The build number, like `WS-263.7307.202`; throws when the folder is not an IDE.
 */
export function ideBuild(ideHome: string) {
  const file = path.join(ideHome, BUILD_FILE);
  if (!existsSync(file)) {
    throw new Error(
      `${ideHome} is not an IDE folder (no ${BUILD_FILE}): pass the folder that holds bin and lib as --ide`
    );
  }

  return readFileSync(file, "utf8").trim();
}

/**
 * Where the model of a build is kept, so an IDE is read once. The name holds the shape's version, so projects on two
 * releases of the framework do not overwrite each other's models.
 */
export function cachedModelPath(build: string) {
  return path.join(CACHE_DIRECTORY, `${build}.v${MODEL_SCHEMA_VERSION}.json`);
}

/**
 * The model of a build from the cache.
 *
 * @param build - The build number, or several joined by `+` for the merge of their models.
 * @returns The model, or nothing when it was never dumped or was written by another version of the dumper.
 */
export function loadCachedModel(build: string) {
  return mergedFrom({
    build,
    read: readCachedModel
  });
}

/**
 * Like `loadCachedModel`, but a model of the earlier shape will do: for a generator that reads no Kotlin declarations,
 * which must check a file made from a build that is no longer installed.
 *
 * @example
 * const model = loadGeneratorModel("WS-263.7307.202");
 * @param build - The build number, or several joined by `+`.
 * @returns The model, or nothing when neither shape was dumped.
 */
export function loadGeneratorModel(build: string) {
  return mergedFrom({
    build,
    read: named => readCachedModel(named) ?? readEarlierModel(named)
  });
}

function mergedFrom({ build, read }: { build: string; read: typeof readCachedModel }) {
  const models = build.split(BUILD_SEPARATOR).map(read);
  const isComplete = models.every(model => model !== undefined);
  return isComplete ? mergeModels(models) : undefined;
}

function readCachedModel(build: string) {
  const file = cachedModelPath(build);
  if (!existsSync(file)) {
    return undefined;
  }

  return modelSchema.safeParse(JSON.parse(readFileSync(file, "utf8"))).data;
}

function readEarlierModel(build: string) {
  const file = path.join(CACHE_DIRECTORY, `${build}.json`);
  if (!existsSync(file)) {
    return undefined;
  }

  return earlierModelSchema.safeParse(JSON.parse(readFileSync(file, "utf8"))).data;
}

/**
 * The model of an IDE: from the cache, or else dumped now by the JVM tool in
 * `tooling/metadata` through its own Gradle wrapper, which takes some seconds.
 *
 * @param options - The IDE folder, and whether to dump again even when cached.
 * @returns The model.
 */
export async function loadModel({ ideHome, isFresh = false }: { ideHome: string; isFresh?: boolean }) {
  const build = ideBuild(ideHome);
  const cached = isFresh ? undefined : loadCachedModel(build);
  if (cached !== undefined) {
    return cached;
  }

  const file = cachedModelPath(build);
  await runGradle({
    hostDirectory: DUMPER_PROJECT,
    task: GradleTask.RUN,
    ideHome,
    properties: {
      ide: path.resolve(ideHome).replaceAll(path.sep, "/"),
      out: file.replaceAll(path.sep, "/")
    }
  });
  const parsed = modelSchema.safeParse(JSON.parse(readFileSync(file, "utf8")));
  if (!parsed.success) {
    throw new Error(`${file} is not a metadata model: ${z.prettifyError(parsed.error)}`);
  }

  return parsed.data;
}

function cachedIconsPath(build: string) {
  return path.join(CACHE_DIRECTORY, `${build}.icons.json`);
}

/**
 * The names of the icons of a build from the cache.
 *
 * @param build - The build number.
 * @returns The names, or nothing when they were never dumped.
 */
export function loadCachedIconNames(build: string) {
  const file = cachedIconsPath(build);
  return existsSync(file) ? z.array(z.string()).parse(JSON.parse(readFileSync(file, "utf8"))) : undefined;
}

/**
 * The names an IDE gives its icons in code (`AllIcons.Actions.Copy`), from the cache or else dumped now by the JVM
 * tool in `tooling/metadata`, next to the metadata model of the same build.
 *
 * @param options - The IDE folder, and whether to dump again even when cached.
 * @returns The names, sorted.
 */
export async function loadIconNames({ ideHome, isFresh = false }: { ideHome: string; isFresh?: boolean }) {
  const build = ideBuild(ideHome);
  const cached = isFresh ? undefined : loadCachedIconNames(build);
  if (cached !== undefined) {
    return cached;
  }

  const icons = cachedIconsPath(build);
  await runGradle({
    hostDirectory: DUMPER_PROJECT,
    task: GradleTask.RUN,
    ideHome,
    properties: {
      ide: path.resolve(ideHome).replaceAll(path.sep, "/"),
      out: cachedModelPath(build).replaceAll(path.sep, "/"),
      icons: icons.replaceAll(path.sep, "/")
    }
  });
  return z.array(z.string()).parse(JSON.parse(readFileSync(icons, "utf8")));
}
