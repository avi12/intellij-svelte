import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";

import { renderGeneratedEnums, renderGeneratedManifest } from "#src/manifest/generate.js";
import { IDE_HOME_VARIABLE, loadCachedModel, loadModel } from "#src/metadata/loader.js";
import type { Model } from "#src/metadata/model.js";

import { pointData } from "./point-data.ts";

// Writes the typed manifest's generated files from the metadata model:
//   bun run gen:manifest --ide <IDE folder>   regenerate for that IDE's build
//   bun run gen:manifest --check              fail when a file is not what the model gives
// It also writes the extension point tables as the data the Rust toolchain embeds; rebuild the addon after.
// Without --ide the model is the cached one of the build the files were generated from.

const OUTPUT = "src/manifest/generated/extension-points.ts";
const OUTPUTS: Readonly<Record<string, (model: Model) => string>> = {
  [OUTPUT]: renderGeneratedManifest,
  "src/manifest/generated/enums.ts": renderGeneratedEnums
};
const POINT_DATA = "tooling/crates/toolchain/data/extension-points.json";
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
function report({ file, isCurrent }: { file: string; isCurrent: boolean }) {
  if (isCurrent) {
    console.log(`${file} is up to date`);
    return;
  }

  console.error(`${file} is not what the metadata model gives: run bun run gen:manifest`);
  process.exitCode = 1;
}

const model = await modelFor(values.ide);
await Promise.all(
  Object.entries(OUTPUTS).map(async ([file, render]) => {
    const expected = render(model);
    if (values.check) {
      report({
        file,
        isCurrent: existsSync(file) && (await readFile(file, "utf8")) === expected
      });
      return;
    }

    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, expected);
    console.log(`wrote ${file}`);
  })
);

// The data is read off the schemas just written, so it is imported only now
const points = await pointData();
if (values.check) {
  // The formatter lays the file out, so what is compared is what it says
  const isCurrent =
    existsSync(POINT_DATA) && JSON.stringify(JSON.parse(await readFile(POINT_DATA, "utf8"))) === JSON.stringify(points);
  report({
    file: POINT_DATA,
    isCurrent
  });
} else {
  await writeFile(POINT_DATA, JSON.stringify(points));
  // Written the way the repository's formatter writes it, so a fresh dump leaves no diff
  spawnSync(process.execPath, ["node_modules/oxfmt/bin/oxfmt", "--config", ".oxfmtrc.json", POINT_DATA], {
    stdio: "inherit"
  });
  console.log(`wrote ${POINT_DATA}`);
}
