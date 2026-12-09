import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

import { generationModel } from "#scripts/metadata/generation-model.ts";
import { renderExtensionTypings } from "#src/toolchain/extensions.js";

// Writes the typed extension points from the metadata model:
//   bun run gen:extensions --ide <IDE> ...      regenerate for those IDEs (folders or cached builds)
//   bun run gen:extensions --check              fail when the file is not what the model gives
// Without --ide the model is the cached one of the builds the file was generated from.

const OUTPUT = "src/extensions/generated/extension-points.ts";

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
const expected = renderExtensionTypings(
  await generationModel({
    ides: values.ide,
    output: OUTPUT
  })
);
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
