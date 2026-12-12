import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { cssProperties } from "./catalog.ts";

// Properties that accept and do the same (the four sides of a padding) share a row
function propertyTable() {
  const rows = new Map<string, string[]>();
  for (const { name, accepts, effect } of cssProperties()) {
    const row = `${accepts} | ${effect}`;
    rows.set(row, [...(rows.get(row) ?? []), `\`${name}\``]);
  }

  const lines = [...rows].map(([row, names]) => `| ${names.join(", ")} | ${row} |`);
  return ["| Property | Value | Effect |", "| --- | --- | --- |", ...lines].join("\n");
}

test("the styling guide lists exactly the properties the registry supports", () => {
  const readme = readFileSync(new URL("../../docs/guide/styling.md", import.meta.url), "utf8").replaceAll("\r\n", "\n");
  const table = /<!-- css-properties:start -->\n([\s\S]*?)\n<!-- css-properties:end -->/u.exec(readme)?.[1];
  assert.equal(table, propertyTable());
});
