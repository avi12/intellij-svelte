import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";

import { Area } from "./areas.ts";
import { decide, Status } from "./decide.ts";
import { cssFeatures } from "./features.ts";
import { supportPage } from "./page.ts";
import { withPropertyTable } from "./property-table.ts";

// What of the web's CSS the engine has, as the page `docs/css-support.md` and the property table of the styling guide:
//   bun run gen:css-support                 write both
//   bun run gen:css-support --check         fail when one is not what the engine gives, or a feature is undecided
//   bun run gen:css-support --area text     print what is undecided or claimed wrongly in one area, and write nothing

const PAGE = "docs/css-support.md";
const GUIDE = "docs/guide/styling.md";

const { values } = parseArgs({
  options: {
    area: {
      type: "string"
    },
    check: {
      type: "boolean",
      default: false
    }
  }
});
const decisions = cssFeatures().map(decide);
const open = decisions.filter(({ status }) => status === Status.UNDECIDED || status === Status.WRONG);
if (values.area !== undefined) {
  const names: readonly string[] = Object.values(Area);
  if (!names.includes(values.area)) {
    throw new Error(`--area takes one of ${names.join(", ")}`);
  }

  const mine = open.filter(({ area }) => area === values.area);
  const total = decisions.filter(({ area }) => area === values.area).length;
  for (const { key, status, detail } of mine) {
    console.log(`${status} ${key}: ${detail}`);
  }

  console.log(`${mine.length} of ${total} features of ${values.area} are open`);
} else {
  const guide = readFileSync(GUIDE, "utf8").replaceAll("\r\n", "\n");
  const outputs = {
    [PAGE]: supportPage(decisions),
    [GUIDE]: withPropertyTable(guide)
  };
  const stale = Object.entries(outputs)
    .filter(([file, text]) => !existsSync(file) || readFileSync(file, "utf8").replaceAll("\r\n", "\n") !== text)
    .map(([file]) => file);
  if (values.check) {
    const isDone = stale.length === 0 && open.length === 0;
    if (!isDone) {
      console.error(
        `Stale: ${stale.join(", ") || "nothing"}; open features: ${open.length}. Run bun run gen:css-support`
      );
      process.exitCode = 1;
    }
  } else {
    for (const [file, text] of Object.entries(outputs)) {
      writeFileSync(file, text);
    }
  }
}
