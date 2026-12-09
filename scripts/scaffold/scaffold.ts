// `bun run scaffold <area | kind> <group>/<name> [--group <subfolder>] [--root <folder>]`: the files of a new
// capability and its lines in the aggregators (README "Extending"). `--group` names the subfolder of an area's group.
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { scaffoldArea } from "./area.ts";
import { scaffoldKind } from "./kind.ts";
import { spellings } from "./names.ts";

const SCAFFOLDS = {
  area: scaffoldArea,
  kind: scaffoldKind
} as const;
const TARGET = /^([a-z]+)\/([a-z]+(?:-[a-z]+)*)$/u;
const USAGE = `bun run scaffold <${Object.keys(SCAFFOLDS).join(" | ")}> <group>/<kebab-name> [--group <subfolder>]`;

function isScaffold(value: string): value is keyof typeof SCAFFOLDS {
  return value in SCAFFOLDS;
}

function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      root: {
        type: "string"
      },
      group: {
        type: "string"
      }
    }
  });
  const [what = "", target = ""] = positionals;
  const [, group, name] = TARGET.exec(target) ?? [];
  const isValid = isScaffold(what) && group !== undefined && name !== undefined;
  if (!isValid) {
    throw new Error(USAGE);
  }

  console.log(
    SCAFFOLDS[what]({
      root: values.root ?? fileURLToPath(new URL("../..", import.meta.url)),
      group,
      subfolder: values.group,
      names: spellings(name)
    })
  );
}

main();
