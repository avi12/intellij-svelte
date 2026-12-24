import assert from "node:assert/strict";
import { test } from "node:test";

import { cssValueFunctionRows, cssValueHover, cssValueInlays, valuePicture } from "./index.ts";

test("each kind of value draws a picture", () => {
  const cases: readonly [string, string, RegExp][] = [
    ["background", "linear-gradient(to right, red, blue 80%)", /<linearGradient/u],
    ["background-image", "radial-gradient(circle at 30% 40%, #fff, #000)", /<radialGradient/u],
    ["background-image", "conic-gradient(from 90deg, #f00, #00f)", /<path d="M/u],
    ["box-shadow", "0 4px 8px rgba(0,0,0,.4), inset 0 1px 2px red", /<feGaussianBlur/u],
    ["transform", "rotate(20deg) scale(1.2)", /matrix\(1.1276 0.4104 -0.4104 1.1276 0 0\)/u],
    ["filter", "blur(2px) sepia(50%)", /<feGaussianBlur stdDeviation="2"/u],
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

/** The markup of a value's picture, or "none". */
function drawn(declaration: { property: string; value: string }) {
  return valuePicture(declaration) ?? "none";
}

test("a shadow reads its color in any form and place, and its lengths in any unit", () => {
  for (const [value, rect] of [
    ["0 4px 8px rgb(0 128 255 / 90%)", 'y="14" width="32" height="20" fill="rgba(0,128,255,0.9)"'],
    ["hsl(120 100 50) 0 4px 8px", 'y="14" width="32" height="20" fill="rgba(0,255,0,1)"'],
    ["0 .25rem .5rem red", 'y="14" width="32" height="20" fill="rgba(255,0,0,1)"'],
    ["0 calc(2px * 2) 8px red", 'y="14" width="32" height="20" fill="rgba(255,0,0,1)"'],
    ["0 4px 8px var(--shade)", 'y="14" width="32" height="20" fill="rgba(0,0,0,.5)"']
  ] as const) {
    assert.ok(
      drawn({
        property: "box-shadow",
        value
      }).includes(rect),
      value
    );
  }
  assert.match(
    drawn({
      property: "filter",
      value: "drop-shadow(red 2px 0.25rem 3px)"
    }),
    /<feDropShadow dx="2" dy="4" stdDeviation="3" flood-color="rgba\(255,0,0,1\)"/u
  );
  assert.equal(
    drawn({
      property: "box-shadow",
      value: "none"
    }),
    "none"
  );
});

test("linear() is a line through its stops, drawn smaller when it passes its end", () => {
  assert.match(
    drawn({
      property: "transition",
      value: "all .2s linear(0, .5 25% 75%, 1)"
    }),
    /<path d="M20 34 L27 20 L41 20 L48 6"/u
  );
  assert.match(
    drawn({
      property: "animation-timing-function",
      value: "linear(0, 2, 1)"
    }),
    /<path d="M20 34 L34 6 L48 20"/u
  );
  assert.match(
    drawn({
      property: "transition-timing-function",
      value: "cubic-bezier(calc(1/2), 0, .2, 1)"
    }),
    /<path d="M20 34 C34 34 25.6 6 48 6"/u
  );
});

test("a font shorthand's size is any length, and its weight any number", () => {
  for (const [value, attributes] of [
    ["calc(1rem + 1px)/1.2 Inter", 'font-size="17" font-family="Inter"'],
    ["700 1cap / 1 Inter", 'font-size="11.2" font-family="Inter" font-weight="700"'],
    ["clamp(9px, 1vh, 2rem) Inter", 'font-size="9" font-family="Inter"'],
    ["450 14px Inter, serif", 'font-size="14" font-family="Inter, serif" font-weight="450"']
  ] as const) {
    assert.ok(
      drawn({
        property: "font",
        value
      }).includes(attributes),
      value
    );
  }
});

test("a picture is found in image-set(), in a branch of if() and past !important", () => {
  for (const value of [
    "image-set(linear-gradient(red, blue) 1x)",
    "if(media(print): none; else: linear-gradient(red, blue))",
    "url('a;b.png'), linear-gradient(red, blue) !important"
  ]) {
    assert.match(
      drawn({
        property: "background",
        value
      }),
      /<linearGradient/u,
      value
    );
  }
});
