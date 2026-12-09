import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";

import { buildContract, serializeContract, serializeNativeExamples } from "#src/protocol/contract/build.js";

// Writes the contract fixture every language tests against, from the zod schemas:
//   bun run gen:contract           regenerate
//   bun run gen:contract --check   fail when a file is not what the schemas give
// An edit of a message shape regenerates the fixture; the next TS, Kotlin and Rust test run reads it, and a side
// that did not follow the shape fails there. The running dev session needs no step: no fixture is read at run time.

const expected = new Map([
  ["src/protocol/contract/wire.schema.json", serializeContract(buildContract())],
  ["tooling/crates/hot-core/tests/wire.json", serializeNativeExamples()]
]);

const { values } = parseArgs({
  // bun run hands the separator over with the arguments after it
  args: process.argv.slice(2).filter(argument => argument !== "--"),
  options: {
    check: {
      type: "boolean",
      default: false
    }
  }
});

const stale = [...expected].filter(([file, content]) => !existsSync(file) || readFileSync(file, "utf8") !== content);
if (values.check) {
  if (stale.length > 0) {
    throw new Error(`${stale.map(([file]) => file).join(", ")} not what the schemas give: run bun run gen:contract`);
  }
} else {
  for (const [file, content] of stale) {
    writeFileSync(file, content);
  }
}
