import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

import { renderGeneratedEnums, renderGeneratedManifest } from "#src/manifest/generate.js";
import { IDE_HOME_VARIABLE, loadCachedModel, loadModel } from "#src/metadata/loader.js";
import type { Model } from "#src/metadata/model.js";

// Writes the typed manifest's generated files from the metadata model:
//   bun run gen:manifest --ide <IDE folder>   regenerate for that IDE's build
//   bun run gen:manifest --check              fail when a file is not what the model gives
// Without --ide the model is the cached one of the build the files were generated from.

const OUTPUT = "src/manifest/generated/extension-points.ts";
const OUTPUTS: Readonly<Record<string, (model: Model) => string>> = {
  [OUTPUT]: renderGeneratedManifest,
  "src/manifest/generated/enums.ts": renderGeneratedEnums
};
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
const model = await modelFor(values.ide);
for (const [file, render] of Object.entries(OUTPUTS)) {
  const expected = render(model);
  if (!values.check) {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, expected);
    console.log(`wrote ${file}`);
  } else if (!existsSync(file) || readFileSync(file, "utf8") !== expected) {
    console.error(`${file} is not what the metadata model gives: run bun run gen:manifest`);
    process.exitCode = 1;
  } else {
    console.log(`${file} is up to date`);
  }
}
