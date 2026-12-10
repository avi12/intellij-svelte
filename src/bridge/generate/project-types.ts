import path from "node:path";

import { z } from "zod";

import { cachedModelFile, IDE_HOME_VARIABLE } from "#src/metadata/loader.js";
import { runStep, toolchain } from "#src/toolchain/addon.js";

// The typings are rendered by `tooling/crates/toolchain/src/bridge`, which `gen:bridge` runs too.

/** Where in the build folder the typings of a project's own classes go. */
const PROJECT_TYPES_FOLDER = "bridge";

/**
 * Writes the typings of a model's classes into a folder, which is replaced; classes the package already has typings
 * for are imported from `intellij-svelte/bridge/types`.
 *
 * @example
 * writeTypings({ modelFile, classes: ["com.example.Greeter"], folder: ".intellij-svelte/java", isOverloadPinned: true });
 *
 * @param request - The IDE's model file; the dump of the plugin's own code, whose types join it; the full class names
 * (without them, every class of the plugin's own code); the folder; and whether each static names its overloads.
 * @returns How many modules were written.
 */
export function writeTypings(request: {
  modelFile: string;
  userModelFile?: string;
  classes?: readonly string[];
  folder: string;
  isOverloadPinned: boolean;
}) {
  return runStep({
    step: toolchain().writeBridgeTypings,
    input: request,
    schema: z.number()
  });
}

/**
 * Writes typings for exactly the classes a project names, from the cached metadata model of the IDE it builds for,
 * into `<outDir>/bridge/`: import them from `<outDir>/bridge/index.ts`. Classes the package already has typings for are
 * imported from `intellij-svelte/bridge/types`, not written again.
 *
 * @example
 * await writeProjectBridgeTypes({ root: ".", outDir: ".intellij-svelte", classes: ["com.intellij.openapi.vfs.VirtualFile"] });
 *
 * @param options - The project folder, the build folder, and the full names of the classes.
 * @returns How many modules were written.
 */
export async function writeProjectBridgeTypes({
  root,
  outDir,
  classes
}: {
  root: string;
  outDir: string;
  classes: readonly string[];
}) {
  const ideHome = process.env[IDE_HOME_VARIABLE];
  if (ideHome === undefined) {
    throw new Error(
      `bridge.classes needs the IDE's metadata model: pass --ide <IDE folder> or set ${IDE_HOME_VARIABLE}`
    );
  }

  return writeTypings({
    modelFile: await cachedModelFile(ideHome),
    classes,
    folder: path.resolve(root, outDir, PROJECT_TYPES_FOLDER),
    isOverloadPinned: true
  });
}
