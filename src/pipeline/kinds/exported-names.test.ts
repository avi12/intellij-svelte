import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { exportedNames } from "./exported-names.ts";

test("a component's exports are read whatever its custom properties hold", context => {
  const folder = mkdtempSync(path.join(tmpdir(), "exported-names-"));
  context.after(() => rmSync(folder, { recursive: true }));
  const file = path.join(folder, "todo.panel.svelte");
  writeFileSync(
    file,
    '<script module>export const panel = 1;</script>\n<p class="a">a</p>\n<style>.a { --x: { a: b } }</style>'
  );
  assert.deepEqual([...exportedNames(file)], ["default", "panel"]);
});
