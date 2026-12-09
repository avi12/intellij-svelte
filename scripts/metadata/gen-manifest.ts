import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";

import { renderGeneratedEnums, renderGeneratedManifest } from "#src/manifest/generate.js";
import type { Model } from "#src/metadata/model.js";

import { generationModel } from "./generation-model.ts";
import { pointData } from "./point-data.ts";

// Writes the typed manifest's generated files from the metadata model:
//   bun run gen:manifest --ide <IDE> ...      regenerate for those IDEs (folders or cached builds)
//   bun run gen:manifest --check              fail when a file is not what the model gives
// It also writes the extension point tables as the data the Rust toolchain embeds; rebuild the addon after.
// Without --ide the model is the cached one of the builds the files were generated from.

const OUTPUT = "src/manifest/generated/extension-points.ts";
const OUTPUTS: Readonly<Record<string, (model: Model) => string>> = {
  [OUTPUT]: renderGeneratedManifest,
  "src/manifest/generated/enums.ts": renderGeneratedEnums
};
const POINT_DATA = "tooling/crates/toolchain/data/extension-points.json";

const { values } = parseArgs({
  // bun run hands the separator over with the arguments after it
  args: process.argv.slice(2).filter(argument => argument !== "--"),
  options: {
    ide: {
      type: "string",
      multiple: true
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

const model = await generationModel({
  ides: values.ide,
  output: OUTPUT
});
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
