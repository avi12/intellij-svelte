import { existsSync, readFileSync } from "node:fs";

import { IDE_HOME_VARIABLE, loadCachedModel, loadGeneratorModel, loadModel } from "#src/metadata/loader.js";
import { mergeModels } from "#src/metadata/merge.js";

const BUILD_IN_HEADER = /metadata model of (\S+)\. Do not edit/u;

function generatedBuild(output: string) {
  return existsSync(output) ? BUILD_IN_HEADER.exec(readFileSync(output, "utf8"))?.[1] : undefined;
}

/** An IDE named as a folder is read from it; named as a build number, from the cache. */
async function namedModel(ide: string) {
  if (existsSync(ide)) {
    return loadModel({ ideHome: ide });
  }

  const model = loadCachedModel(ide);
  if (model === undefined) {
    throw new Error(`${ide} is neither an IDE folder nor a build whose metadata model is cached`);
  }

  return model;
}

/**
 * The model a generator writes the package's typings from: the merge of the
 * IDEs named, or else of the builds the file being written was generated from.
 *
 * @param options - The IDE folders or build numbers given (the IDE the package targets first), and the generated file.
 * @returns The model.
 * @throws {Error} Saying how to name an IDE when none is named and none is cached.
 * @example
 *   const model = await generationModel({ ides: values.ide, output: OUTPUT });
 */
export async function generationModel({ ides = [], output }: { ides?: readonly string[] | undefined; output: string }) {
  const environment = process.env[IDE_HOME_VARIABLE];
  const named = ides.length === 0 && environment !== undefined ? [environment] : ides;
  if (named.length > 0) {
    return mergeModels(await Promise.all(named.map(namedModel)));
  }

  const build = generatedBuild(output);
  const model = build === undefined ? undefined : loadGeneratorModel(build);
  if (model === undefined) {
    throw new Error(
      `No metadata model${build === undefined ? "" : ` of ${build}`} in the cache: pass --ide <IDE folder> or set ${IDE_HOME_VARIABLE}`
    );
  }

  return model;
}
