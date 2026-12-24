import assert from "node:assert/strict";
import { test } from "node:test";

import { cssVarValueInlays, varValueHint } from "#src/css/previews/custom/var-value-hints.js";

test("varValueHint shows a length, a thickness list, a number, a font family and a weight", () => {
  const shown = [
    ["<length>{1,4}", "4px"],
    ["<length>{1,4}", "5px 11px 6px 11px"],
    ["<number> | <length>", "0.8"],
    ["<family-name>", "Segoe UI Variable Text"],
    ["<font-weight-absolute>", "600"]
  ].map(
    ([syntax, light]) =>
      varValueHint({
        syntax,
        light
      })?.text
  );
  assert.deepEqual(shown, ["4px", "5px 11px 6px 11px", "0.8", "Segoe UI Variable Text", "600"]);
});

test("varValueHint shows light | dark only when the themes differ", () => {
  assert.equal(
    varValueHint({
      syntax: "<length>",
      light: "4px",
      dark: "8px"
    })?.text,
    "4px | 8px"
  );
  assert.equal(
    varValueHint({
      syntax: "<length>",
      light: "4px",
      dark: "4px"
    })?.text,
    "4px"
  );
  assert.equal(varValueHint({ dark: "2px" })?.text, "2px");
});

test("varValueHint leaves colors to the gutter swatch, by syntax or by value", () => {
  assert.equal(
    varValueHint({
      syntax: "<color>",
      light: "red"
    }),
    undefined
  );
  assert.equal(
    varValueHint({
      light: "#0067c0",
      dark: "rgb(76 194 255)"
    }),
    undefined
  );
  assert.equal(varValueHint({ light: "transparent" }), undefined);
  assert.equal(
    varValueHint({
      syntax: "*",
      light: "oklch(0.7 0.1 200)"
    }),
    undefined
  );
});

test("varValueHint shows a color no swatch can: a var(), a system color, one theme of two", () => {
  for (const light of ["var(--other)", "AccentColor", "currentcolor"]) {
    assert.equal(
      varValueHint({
        syntax: "<color>",
        light
      })?.text,
      light
    );
  }

  assert.equal(
    varValueHint({
      syntax: "<color>",
      light: "red",
      dark: "attr(data-dark)"
    })?.text,
    "red | attr(data-dark)"
  );
  assert.equal(
    varValueHint({
      syntax: "<custom-ident>",
      light: "red"
    })?.text,
    "red"
  );
});

test("varValueHint draws nothing for a property without a value", () => {
  assert.equal(varValueHint({ syntax: "<length>" }), undefined);
  assert.equal(varValueHint({ light: "  " }), undefined);
});

test("varValueHint shortens a long value and keeps it whole for the tooltip", () => {
  const family = "Segoe UI Variable Text, Segoe UI, Tahoma, Geneva, sans-serif";
  const hint = varValueHint({
    syntax: "<family-name>#",
    light: family
  });
  assert.ok(hint !== undefined && hint.text.endsWith("…") && hint.text.length <= 32);
  assert.equal(hint?.full, family);
});

const TOKENS = [
  {
    name: "--corner",
    syntax: "<length>{1,4}",
    light: "4px"
  },
  {
    name: "--accent",
    syntax: "<color>",
    light: "#005fb8",
    dark: "#60cdff"
  }
];

test("cssVarValueInlays puts the value right before var, and nothing before a color or an unknown name", () => {
  const text = "a { border-radius: var(--corner); color: var(--accent); margin: var(--mine); }";
  const inlays = cssVarValueInlays({
    text,
    path: "app.css",
    properties: TOKENS
  });
  assert.deepEqual(inlays, [
    {
      offset: text.indexOf("var(--corner"),
      text: "4px",
      tooltip: "--corner: 4px"
    }
  ]);
});

test("cssVarValueInlays draws nothing when the plugin's setting turns the hints off", () => {
  assert.deepEqual(
    cssVarValueInlays({
      text: "a { border-radius: var(--corner); }",
      path: "app.css",
      properties: TOKENS,
      isEnabled: false
    }),
    []
  );
});
