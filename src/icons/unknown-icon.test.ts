import assert from "node:assert/strict";
import { test } from "node:test";

import { ICON_NAMES } from "./generated/icon-names.ts";
import { suggestIcons } from "./unknown-icon.ts";

test("the generated list has the IDE's icons by the names code gives them", () => {
  assert.ok(ICON_NAMES.includes("AllIcons.Actions.Copy"));
  assert.ok(ICON_NAMES.includes("AllIcons.General.Add"));
});

test("a mistyped name is pointed at the names that end alike, then those of its group", () => {
  const names = ["AllIcons.Actions.Copy", "AllIcons.General.Copy", "AllIcons.Actions.Paste"];
  assert.deepEqual(
    suggestIcons({
      name: "AllIcon.Actions.Copy",
      names
    }),
    ["AllIcons.Actions.Copy", "AllIcons.General.Copy"]
  );
  assert.deepEqual(
    suggestIcons({
      name: "AllIcons.Actions.Nothing",
      names
    }),
    ["AllIcons.Actions.Copy", "AllIcons.Actions.Paste"]
  );
});
