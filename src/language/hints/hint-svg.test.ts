import assert from "node:assert/strict";
import { test } from "node:test";

import { HINT_HEIGHT, labelSvg, labelWidth, swatchSvg } from "#src/language/hints/hint-svg.js";
import { PICTURE_FONT } from "#src/language/pictures/picture-font.js";

test("a swatch fills an inset square with the color and outlines it", () => {
  const svg = swatchSvg("#0067c0");
  assert.match(svg, /^<svg [^>]*width="16" height="16"/u);
  assert.match(svg, /<rect x="2" y="2" width="12" height="12" fill="#0067c0" stroke="#88888888"\/>/u);
  assert.match(swatchSvg('"><script>'), /fill="&quot;&gt;&lt;script&gt;"/u);
});

test("a label is as wide as its text plus padding, in the picture font, escaped", () => {
  assert.equal(labelWidth(""), 12);
  assert.equal(labelWidth("16px"), Math.ceil(4 * 6.6 + 12));
  const svg = labelSvg({ label: "a < b" });
  assert.ok(svg.includes(`width="${labelWidth("a < b")}" height="${HINT_HEIGHT}"`));
  assert.ok(svg.includes(PICTURE_FONT));
  assert.ok(svg.includes('fill="currentColor"'));
  assert.ok(svg.includes(">a &lt; b</text>"));
  assert.ok(
    labelSvg({
      label: "x",
      color: "#ff0000"
    }).includes('fill="#ff0000"')
  );
});
