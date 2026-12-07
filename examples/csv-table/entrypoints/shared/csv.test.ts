import assert from "node:assert/strict";
import { test } from "node:test";

import { appendedRow, rowsOf } from "./csv.ts";

test("lines become rows of cells, and a new row is as wide as the header", () => {
  assert.deepEqual(rowsOf("a,b\n1,2\n"), [
    ["a", "b"],
    ["1", "2"]
  ]);
  assert.deepEqual(appendedRow("a,b"), {
    start: 3,
    end: 3,
    text: "\n,\n"
  });
});
