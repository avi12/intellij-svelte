import { renderCensus } from "./census.ts";
import { cachedModelPath, IDE_HOME_VARIABLE, loadModel } from "./loader.ts";

/**
 * The IDE a command reads: the `--ide` flag, or else the environment.
 *
 * @param flag - What `--ide` was given, if anything.
 * @returns The folder; throws saying how to name one when neither is set.
 */
function resolveIdeHome(flag: string | undefined) {
  const ideHome = flag ?? process.env[IDE_HOME_VARIABLE];
  if (ideHome === undefined) {
    throw new Error(`No IDE to read: pass --ide <IDE folder> or set ${IDE_HOME_VARIABLE}`);
  }

  return ideHome;
}

/**
 * `intellij-svelte metadata --ide <home>`: reads the IDE into its metadata
 * model (always anew, replacing the cached one) and prints the census.
 *
 * @param options - What `--ide` was given.
 */
export async function runMetadataCommand({ ide }: { ide: string | undefined }) {
  const model = await loadModel({
    ideHome: resolveIdeHome(ide),
    isFresh: true
  });
  console.log([...renderCensus(model), `model: ${cachedModelPath(model.build)}`].join("\n"));
}
