import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { CURSORS } from "#src/css/previews/drawings/cursors.js";
import { drawingOf, VENDOR_PREFIXES, withoutVendorPrefix } from "#src/css/previews/drawings/vendor.js";

test("every vendor prefix comes off, and a value without one stays", () => {
  for (const prefix of VENDOR_PREFIXES) {
    assert.equal(withoutVendorPrefix(`${prefix}grab`), "grab");
  }
  assert.equal(withoutVendorPrefix("grab"), "grab");
  assert.equal(withoutVendorPrefix("-custom-grab"), "-custom-grab");
});

test("a prefixed value shares the drawing of its twin, not a copy", () => {
  const grab = CURSORS.get("grab");
  assert.ok(grab !== undefined);
  for (const prefix of VENDOR_PREFIXES) {
    assert.equal(
      drawingOf({
        drawings: CURSORS,
        value: `${prefix}grab`
      }),
      grab
    );
  }
});

test("a value with no drawing of its own or of a twin has none", () => {
  assert.equal(
    drawingOf({
      drawings: CURSORS,
      value: "-webkit-nothing"
    }),
    undefined
  );
});

test("the Kotlin host strips the same prefixes", () => {
  const source = readFileSync(
    new URL("../../../../host/src/main/kotlin/com/avi12/intellijsvelte/completion/VendorPrefix.kt", import.meta.url),
    "utf8"
  );
  const listed = [...(source.match(/listOf\(([^)]*)\)/u)?.[1] ?? "").matchAll(/"([^"]+)"/gu)].map(match => match[1]);
  assert.deepEqual(listed, [...VENDOR_PREFIXES]);
});
