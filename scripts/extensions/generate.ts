import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

import { renderExtensionTypings } from "#src/extensions/typings/typings.js";
import { IDE_HOME_VARIABLE, loadCachedModel, loadModel } from "#src/metadata/loader.js";

// Writes the typed extension points from the metadata model:
//   bun run gen:extensions --ide <IDE folder>   regenerate for that IDE's build
//   bun run gen:extensions --check              fail when the file is not what the model gives
// Without --ide the model is the cached one of the build the file was generated from.

const OUTPUT = "src/extensions/generated/extension-points.ts";
const BUILD_IN_HEADER = /metadata model of (\S+)\. Do not edit/u;

function generatedBuild() {
  return existsSync(OUTPUT) ? BUILD_IN_HEADER.exec(readFileSync(OUTPUT, "utf8"))?.[1] : undefined;
}

async function modelFor(ide: string | undefined) {
  const ideHome = ide ?? process.env[IDE_HOME_VARIABLE];
  if (ideHome !== undefined) {
    return loadModel({ ideHome });
  }

  const build = generatedBuild();
  const model = build === undefined ? undefined : loadCachedModel(build);
  if (model === undefined) {
    throw new Error(
      `No metadata model${build === undefined ? "" : ` of ${build}`} in the cache: pass --ide <IDE folder> or set ${IDE_HOME_VARIABLE}`
    );
  }

  return model;
}

const { values } = parseArgs({
  // bun run hands the separator over with the arguments after it
  args: process.argv.slice(2).filter(argument => argument !== "--"),
  options: {
    ide: {
      type: "string"
    },
    check: {
      type: "boolean",
      default: false
    }
  }
});
const expected = renderExtensionTypings(await modelFor(values.ide));
if (!values.check) {
  mkdirSync(path.dirname(OUTPUT), { recursive: true });
  writeFileSync(OUTPUT, expected);
  console.log(`wrote ${OUTPUT}`);
} else if (!existsSync(OUTPUT) || readFileSync(OUTPUT, "utf8") !== expected) {
  console.error(`${OUTPUT} is not what the metadata model gives: run bun run gen:extensions`);
  process.exitCode = 1;
} else {
  console.log(`${OUTPUT} is up to date`);
}
