import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { withPropertyTable } from "#scripts/css-support/property-table.ts";

test("the styling guide lists exactly the properties the registry supports", () => {
  const guide = readFileSync(new URL("../../docs/guide/styling.md", import.meta.url), "utf8").replaceAll("\r\n", "\n");
  assert.equal(guide, withPropertyTable(guide));
});
