import { readFileSync } from "node:fs";

import { PROTOCOL_VERSION } from "#src/protocol/names/message-type.js";
import { Tag } from "#src/protocol/names/tag.js";
import { WireKey } from "#src/protocol/names/wire-keys.js";

import type { AreaNames } from "./render.ts";

const AGGREGATOR = "src/protocol/names/message-type.ts";
const AREA_IMPORT = /import \{ (\w+) \} from "(#src\/protocol\/areas\/([^"]+))\.js";/gu;

/** The areas the aggregator merges, in its spread order, each with its own messages (read from the area's own export). */
export async function loadAreas() {
  const text = readFileSync(AGGREGATOR, "utf8");
  const imports = new Map(
    [...text.matchAll(AREA_IMPORT)].flatMap(([, constant, specifier, file]) =>
      constant === undefined || specifier === undefined || file === undefined
        ? []
        : [
            [
              constant,
              {
                specifier,
                file
              }
            ] as const
          ]
    )
  );
  const order = [...text.matchAll(/^ {2}\.\.\.(\w+),?$/gmu)].flatMap(([, constant]) =>
    constant === undefined ? [] : [constant]
  );
  const areas: AreaNames[] = [];
  for (const constant of order) {
    const source = imports.get(constant);
    if (source === undefined) {
      throw new Error(`${AGGREGATOR} spreads ${constant}, which it does not import from src/protocol/areas`);
    }

    const module: Record<string, Record<string, string> | undefined> = await import(`${source.specifier}.js`);
    const entries = module[constant];
    if (entries === undefined) {
      throw new Error(`${source.specifier} does not export ${constant}, which ${AGGREGATOR} imports from it`);
    }

    areas.push({
      constant,
      file: source.file,
      entries
    });
  }
  return areas;
}

/** Everything the Kotlin names are drawn from. */
export async function loadWireNames() {
  return {
    areas: await loadAreas(),
    version: PROTOCOL_VERSION,
    tags: Tag,
    keys: WireKey
  };
}
