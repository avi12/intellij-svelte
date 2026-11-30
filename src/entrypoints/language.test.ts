import assert from "node:assert/strict";
import { test } from "node:test";

import { FixScope } from "./index.ts";
import type { DiagnosticFix } from "./index.ts";

test("a diagnostic fix is written with the FixScope the entrypoints export", () => {
  const fix: DiagnosticFix = {
    title: "Remove",
    edits: [
      {
        start: 0,
        end: 1,
        text: ""
      }
    ],
    scope: FixScope.FILE
  };
  assert.equal(fix.scope, "file");
});
