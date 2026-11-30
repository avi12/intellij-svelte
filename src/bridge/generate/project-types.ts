import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

import { IDE_HOME_VARIABLE, loadModel } from "#src/metadata/loader.js";

import { CURATED_SELECTION } from "./curated.ts";
import { PROJECT_STYLE } from "./import-style.ts";
import { generateBridge } from "./render-project.ts";
import { selectClasses } from "./select.ts";

/** Where in the build folder the typings of a project's own classes go. */
const PROJECT_TYPES_FOLDER = "bridge";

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

  const model = await loadModel({ ideHome });
  const known = new Set(model.types.map(type => type.name));
  const missing = classes.filter(name => !known.has(name));
  if (missing.length > 0) {
    throw new Error(
      `bridge.classes names ${missing.join(", ")}, which the metadata model of ${model.build} does not have: it holds the ` +
        "classes the IDE's extension points reach. Call the others with bridge.call and write the type of what they answer yourself"
    );
  }

  const own = selectClasses({
    model,
    selection: {
      classes
    }
  });
  const curated = selectClasses({
    model,
    selection: CURATED_SELECTION
  });
  const { files } = generateBridge({
    model,
    selection: {
      classes
    },
    style: PROJECT_STYLE,
    external: new Map([...curated].filter(([name]) => !own.has(name)))
  });
  const folder = path.resolve(root, outDir, PROJECT_TYPES_FOLDER);
  rmSync(folder, {
    recursive: true,
    force: true
  });
  for (const [relative, text] of files) {
    const file = path.join(folder, relative);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, text);
  }

  return files.size;
}
