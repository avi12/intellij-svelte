import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { PROPERTY_PREVIEWS } from "#src/css/previews/drawings/tables.js";
import { UNDRAWN } from "#src/css/previews/drawings/undrawn.js";
import { drawingOf } from "#src/css/previews/drawings/vendor.js";

const CATALOG = new URL("../../../../host/src/main/resources/intellij-svelte/css-keywords.json", import.meta.url);

interface Catalog {
  properties: Record<string, { values?: Record<string, string> } | undefined>;
}

const { properties }: Catalog = JSON.parse(readFileSync(CATALOG, "utf8"));

test("every keyword the catalog lists for a property with pictures is drawn or named as undrawn with a reason", () => {
  for (const [property, drawings] of PROPERTY_PREVIEWS) {
    const undrawn = UNDRAWN.get(property) ?? new Map<string, string>();
    for (const keyword of Object.keys(properties[property]?.values ?? {})) {
      const isDrawn =
        drawingOf({
          drawings,
          value: keyword
        }) !== undefined;
      assert.ok(isDrawn || undrawn.has(keyword), `${property}: ${keyword} has no drawing and is not in UNDRAWN`);
    }
  }
});

test("an undrawn value is not drawn, and every one is a keyword of its property", () => {
  for (const [property, values] of UNDRAWN) {
    const drawings = PROPERTY_PREVIEWS.get(property);
    assert.ok(drawings !== undefined, `${property} has no pictures`);
    for (const [keyword, reason] of values) {
      assert.ok(reason.length > 0);
      assert.equal(
        drawingOf({
          drawings,
          value: keyword
        }),
        undefined,
        `${property}: ${keyword} is drawn`
      );
      assert.ok(keyword in (properties[property]?.values ?? {}), `${property}: ${keyword} is not in the catalog`);
    }
  }
});

test("a drawing follows the theme: only currentColor, never a fixed color", () => {
  const fixed = /(?:fill|stroke)="(?!none|currentColor)[^"]+"/u;
  for (const [property, drawings] of PROPERTY_PREVIEWS) {
    for (const [keyword, drawing] of drawings) {
      assert.doesNotMatch(drawing, fixed, `${property}: ${keyword}`);
      assert.doesNotMatch(drawing, /#[\da-f]{3,8}\b/iu, `${property}: ${keyword}`);
    }
  }
});

test("a drawing is well formed markup: tags balance", () => {
  for (const [property, drawings] of PROPERTY_PREVIEWS) {
    for (const [keyword, drawing] of drawings) {
      const opened = (drawing.match(/<(?:g|text)[\s>]/gu) ?? []).length;
      const closed = (drawing.match(/<\/(?:g|text)>/gu) ?? []).length;
      assert.equal(opened, closed, `${property}: ${keyword}`);
    }
  }
});
