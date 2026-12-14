import assert from "node:assert/strict";
import { test } from "node:test";

import { shareImages } from "#src/app/features/language/completion/completion-images.js";
import type { WireImage } from "#src/protocol/areas/language/document/language-document.js";

/** About as many rows as an icon font such as Segoe Fluent Icons answers in one completion. */
const ROW_COUNT = 1700;
const FIRST_CODE_POINT = 0xe7_00;
const FONT_FAMILY = "Segoe Fluent Icons";
const HEX = 16;
/** How many times smaller the list must be when each row sends a code point instead of an SVG. */
const SAVING = 3;

function svgOf(codePoint: number) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16"><text x="8" y="14" font-family="${FONT_FAMILY}" font-size="16" text-anchor="middle" fill="#1f1f1f">&#x${codePoint.toString(HEX)};</text></svg>`;
}

function wireBytes(imageOf: (codePoint: number) => WireImage) {
  const items = Array.from({ length: ROW_COUNT }, (_, index) => {
    const codePoint = FIRST_CODE_POINT + index;
    return {
      label: `Glyph${codePoint}`,
      image: imageOf(codePoint)
    };
  });
  return Buffer.byteLength(
    JSON.stringify(
      shareImages({
        items,
        images: {}
      })
    )
  );
}

test("an icon font's completion sends a code point per row, a fraction of an SVG per row", context => {
  const asSvg = wireBytes(codePoint => ({
    svg: svgOf(codePoint)
  }));
  const asGlyph = wireBytes(codePoint => ({
    glyph: {
      fontFamily: FONT_FAMILY,
      codePoint
    }
  }));
  context.diagnostic(`${ROW_COUNT} rows: ${asSvg} bytes as SVG, ${asGlyph} bytes as glyphs`);
  assert.ok(asGlyph * SAVING < asSvg, `${asGlyph} bytes as glyphs is not under a third of ${asSvg} as SVG`);
});
