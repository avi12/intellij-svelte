import { IDE_HOME_VARIABLE, loadModel } from "#src/metadata/loader.js";

let model: ReturnType<typeof loadModel> | undefined;

/**
 * The metadata model of the IDE the build targets, read once per build.
 * The CLI puts `--ide` in the environment, so the variable is the one source.
 *
 * @returns The model; throws saying how to name the IDE when none is named.
 */
export function extensionModel() {
  const ideHome = process.env[IDE_HOME_VARIABLE];
  if (ideHome === undefined) {
    throw new Error(
      `Extension entrypoints are checked against the IDE's own extension points: pass --ide <IDE folder> or set ${IDE_HOME_VARIABLE}`
    );
  }

  model ??= loadModel({ ideHome });
  return model;
}
