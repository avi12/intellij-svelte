import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

const PROTOCOL = new URL("./", import.meta.url);
const AREAS = new URL("areas/", PROTOCOL);

/** The areas that name messages: a file of `areas/` that exports `<Area>MessageType`. */
const areas = readdirSync(AREAS, {
  recursive: true,
  encoding: "utf8"
})
  .map(file => file.replaceAll("\\", "/"))
  .filter(file => file.endsWith(".ts") && !file.endsWith(".test.ts"))
  .filter(file => /export const \w+MessageType\b/u.test(readFileSync(new URL(file, AREAS), "utf8")))
  .map(file => file.replace(/\.ts$/u, ""));

for (const aggregator of ["names/message-type.ts", "protocol-map.ts", "schemas/schemas.ts"]) {
  test(`${aggregator} merges each area exactly once`, () => {
    const text = readFileSync(new URL(aggregator, PROTOCOL), "utf8");
    const merged = [...text.matchAll(/from "(?:\.|#src\/protocol)\/areas\/([\w/-]+)\.(?:ts|js)"/gu)].flatMap(
      ([, area]) => area ?? []
    );
    assert.deepEqual(
      merged.toSorted((left, right) => left.localeCompare(right)),
      areas.toSorted((left, right) => left.localeCompare(right))
    );
  });
}
