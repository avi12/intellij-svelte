import { existsSync, readFileSync } from "node:fs";

import { z } from "zod";

import { DUMPER_PROJECT, GradleTask, runGradle } from "#src/pipeline/host/host-project.js";
import { runStep, toolchain } from "#src/toolchain/addon.js";

import { modelSchema } from "./model.ts";

// Where the cache is and what dumps into it is `tooling/crates/toolchain/src/metadata`, which the generators read too.

const dumpSchema = z.strictObject({
  ide: z.string(),
  out: z.string()
});

/** The environment variable that names the IDE folder when no `--ide` flag does. */
export const IDE_HOME_VARIABLE = "INTELLIJ_SVELTE_IDE_HOME";

/**
 * The build number of an IDE, which names its model in the cache.
 *
 * @param ideHome - The IDE folder, the one that holds `bin` and `lib`.
 * @returns The build number, like `WS-263.7307.202`; throws when the folder is not an IDE.
 * @example
 *   const build = ideBuild(ideHome);
 */
export function ideBuild(ideHome: string) {
  return runStep({
    step: toolchain().ideBuild,
    input: ideHome,
    schema: z.string()
  });
}

/**
 * Where the model of a build is kept, so an IDE is read once.
 *
 * @param build - The build number.
 * @returns The file.
 * @example
 *   const file = cachedModelPath("WS-263.7307.202");
 */
export function cachedModelPath(build: string) {
  return runStep({
    step: toolchain().cachedModelPath,
    input: build,
    schema: z.string()
  });
}

/**
 * The model of a build from the cache.
 *
 * @param build - The build number.
 * @returns The model, or nothing when it was never dumped or was written by another version of the dumper.
 * @example
 *   const model = loadCachedModel("WS-263.7307.202");
 */
export function loadCachedModel(build: string) {
  const file = cachedModelPath(build);
  if (!existsSync(file)) {
    return undefined;
  }

  return modelSchema.safeParse(JSON.parse(readFileSync(file, "utf8"))).data;
}

/** Reads an IDE into the cache with the JVM tool in `tooling/metadata`, through its own Gradle wrapper. */
async function dumpModel(ideHome: string) {
  await runGradle({
    hostDirectory: DUMPER_PROJECT,
    task: GradleTask.RUN,
    ideHome,
    properties: runStep({
      step: toolchain().modelDump,
      input: ideHome,
      schema: dumpSchema
    })
  });
}

/**
 * The model of an IDE: from the cache, or else dumped now, which takes some seconds.
 *
 * @param options - The IDE folder, and whether to dump again even when cached.
 * @returns The model.
 * @example
 *   const model = await loadModel({ ideHome });
 */
export async function loadModel({ ideHome, isFresh = false }: { ideHome: string; isFresh?: boolean }) {
  const build = ideBuild(ideHome);
  const cached = isFresh ? undefined : loadCachedModel(build);
  if (cached !== undefined) {
    return cached;
  }

  await dumpModel(ideHome);
  const file = cachedModelPath(build);
  const parsed = modelSchema.safeParse(JSON.parse(readFileSync(file, "utf8")));
  if (!parsed.success) {
    throw new Error(`${file} is not a metadata model: ${z.prettifyError(parsed.error)}`);
  }

  return parsed.data;
}

/**
 * The file that holds the model of an IDE, dumped now when it is not cached: for a step of the addon, which reads the
 * file itself.
 *
 * @param ideHome - The IDE folder.
 * @returns The file.
 * @example
 *   const modelFile = await cachedModelFile(ideHome);
 */
export async function cachedModelFile(ideHome: string) {
  const file = cachedModelPath(ideBuild(ideHome));
  if (!existsSync(file)) {
    await dumpModel(ideHome);
  }

  return file;
}
