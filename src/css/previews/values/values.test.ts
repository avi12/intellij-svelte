import assert from "node:assert/strict";
import { test } from "node:test";

import { functionsOf, splitTopLevel } from "./args.ts";
import { cssValueFunctionRows, cssValueHover, cssValueInlays, valuePicture } from "./index.ts";

test("arguments split at top-level commas only", () => {
  assert.deepEqual(splitTopLevel({ text: "red, rgb(0, 0, 0) 50%, blue" }), ["red", "rgb(0, 0, 0) 50%", "blue"]);
  assert.deepEqual(
    functionsOf("url(a) linear-gradient(red, rgb(1 2 3))").map(call => call.name),
    ["url", "linear-gradient"]
  );
});

test("each kind of value draws a picture", () => {
  const cases: readonly [string, string, RegExp][] = [
    ["background", "linear-gradient(to right, red, blue 80%)", /<linearGradient/u],
    ["background-image", "radial-gradient(circle at 30% 40%, #fff, #000)", /<radialGradient/u],
    ["background-image", "conic-gradient(from 90deg, #f00, #00f)", /<path d="M/u],
    ["box-shadow", "0 4px 8px rgba(0,0,0,.4), inset 0 1px 2px red", /<feGaussianBlur/u],
    ["transform", "rotate(20deg) scale(1.2)", /rotate\(20\) scale\(1.2 1.2\)/u],
    ["filter", "blur(2px) sepia(50%)", /<feGaussianBlur stdDeviation="1"/u],
    ["clip-path", "polygon(50% 0%, 100% 100%, 0% 100%)", /<polygon/u],
    ["transition", "all 1s cubic-bezier(0.4, 0, 0.2, 1)", /<path d="M20 34 C/u],
    ["transition-timing-function", "steps(3, end)", /<path d="M20 34 L20 34/u]
  ];
  for (const [property, value, expected] of cases) {
    assert.match(
      valuePicture({
        property,
        value
      }) ?? "",
      expected,
      `${property}: ${value}`
    );
  }

  assert.equal(
    valuePicture({
      property: "color",
      value: "red"
    }),
    undefined
  );
});

test("hover and inlays find the value in a style block, and rows offer the functions", () => {
  const text = "<style>\n  .a { background: linear-gradient(red, blue); }\n</style>";
  const offset = text.indexOf("linear") + 3;
  const hover = cssValueHover({
    text,
    path: "a.svelte",
    offset
  });
  assert.equal(text.slice(hover?.start, hover?.end), "linear-gradient(red, blue)");
  assert.equal(
    cssValueInlays({
      text,
      path: "a.svelte"
    }).length,
    1
  );
  assert.equal(
    cssValueHover({
      text: "a { color: red }",
      path: "a.css",
      offset: 8
    }),
    null
  );
  const rows = cssValueFunctionRows({
    text: "a { filter: ",
    path: "a.css",
    offset: 12
  });
  assert.ok(rows.length > 0);
});

test("a font shorthand and a family list draw the sample in the font", () => {
  const shorthand =
    valuePicture({
      property: "font",
      value: "italic 700 14px/1.2 'Segoe UI', sans-serif"
    }) ?? "";
  assert.match(shorthand, /font-family="'Segoe UI', sans-serif"/u);
  assert.match(shorthand, /font-weight="700"/u);
  assert.match(shorthand, /font-style="italic"/u);
  assert.match(
    valuePicture({
      property: "font-family",
      value: "Consolas, monospace"
    }) ?? "",
    /font-family="Consolas, monospace"/u
  );
});

// A picture with its generated ids blanked, so two drawings of one value compare equal
function withoutIds(svg: string | undefined) {
  return svg?.replaceAll(/[a-z]+\d+(?=[")])/gu, "id");
}

test("valuePicture draws at a scale, the same picture in a larger box, and unchanged without one", () => {
  const options = {
    property: "box-shadow",
    value: "2px 2px 4px red"
  };
  const plain = valuePicture(options);
  assert.match(plain ?? "", /width="64" height="40" viewBox="0 0 64 40"/u);
  assert.equal(
    withoutIds(
      valuePicture({
        ...options,
        scale: 1
      })
    ),
    withoutIds(plain)
  );
  assert.match(
    valuePicture({
      ...options,
      scale: 2
    }) ?? "",
    /width="128" height="80" viewBox="0 0 64 40"/u
  );
});
