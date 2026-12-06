import assert from "node:assert/strict";
import { test } from "node:test";

import { parseFilter } from "./filter.ts";

test("a CSS filter is read function by function, and a wrong one is refused whole", () => {
  assert.deepEqual(parseFilter("none"), [0]);
  assert.deepEqual(parseFilter("blur(4px) brightness(150%) hue-rotate(0.5turn)"), [3, 0, 4, 1, 1.5, 4, Math.PI]);
  assert.deepEqual(parseFilter("drop-shadow(rgb(255, 0, 0) 1px 2px 3px)"), [1, 9, 1, 2, 3, 0xff_00_00_ff]);
  assert.equal(parseFilter("blur(4px) shine()"), null);
  assert.equal(parseFilter("blur(4)"), null);
});
