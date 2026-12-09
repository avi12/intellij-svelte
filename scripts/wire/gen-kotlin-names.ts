import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

import { renderMessageType, renderStyleKey, renderTag, renderWebMessages } from "./render.ts";
import { loadWireNames } from "./sources.ts";

// Writes the Kotlin names of the wire from the TypeScript ones in src/protocol/names:
//   bun run gen:wire           regenerate
//   bun run gen:wire --check   fail when a file is not what the names give
// An edit of a name regenerates cleanly: run it, and the host's normal Kotlin apply path picks the files up.

const KOTLIN_ROOT = "host/src/main/kotlin/com/avi12/intellijsvelte";

const { areas, version, tags, keys } = await loadWireNames();
const expected = new Map([
  [
    `${KOTLIN_ROOT}/wire/MessageType.kt`,
    renderMessageType({
      areas,
      version
    })
  ],
  [`${KOTLIN_ROOT}/wire/web/WebMessages.kt`, renderWebMessages({ areas })],
  [`${KOTLIN_ROOT}/ui/Tag.kt`, renderTag({ tags })],
  [`${KOTLIN_ROOT}/ui/style/StyleKey.kt`, renderStyleKey({ keys })]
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
    throw new Error(`${stale.map(([file]) => file).join(", ")} not what the TS names give: run bun run gen:wire`);
  }
} else {
  for (const [file, content] of stale) {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, content);
  }
}
