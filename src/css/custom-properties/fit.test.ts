import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { cssValueTypesModule } from "#scripts/css-keywords/gen-css-value-types.ts";
import { syntaxDataTypes } from "#src/css/custom-properties/data-types.js";
import { cssVarFit, VarFit } from "#src/css/custom-properties/fit.js";

test("the generated property types are those the grammars give", () => {
  const file = new URL("generated/property-types.ts", import.meta.url);
  assert.equal(readFileSync(file, "utf8"), cssValueTypesModule(), "run bun run gen:css-value-types");
});

test("a syntax names its types and the ones they stand in for; keywords and * name none", () => {
  assert.deepEqual(syntaxDataTypes("<length-percentage>"), ["length-percentage", "length", "percentage"]);
  assert.deepEqual(syntaxDataTypes("<integer>"), ["integer", "number"]);
  assert.deepEqual(syntaxDataTypes("<length [0,∞]>+ | auto"), ["length"]);
  assert.deepEqual(syntaxDataTypes("*"), []);
  assert.deepEqual(syntaxDataTypes("start | end"), []);
});

test("a custom property fits a property when a type it holds is one the property takes", () => {
  assert.equal(
    cssVarFit({
      property: "border-radius",
      syntax: "<color>"
    }),
    VarFit.UNFIT
  );
  assert.equal(
    cssVarFit({
      property: "border-radius",
      syntax: "<length>"
    }),
    VarFit.FITS
  );
  assert.equal(
    cssVarFit({
      property: "border",
      syntax: "<color>"
    }),
    VarFit.FITS
  );
  assert.equal(
    cssVarFit({
      property: "opacity",
      syntax: "<integer>"
    }),
    VarFit.FITS
  );
  assert.equal(
    cssVarFit({
      property: "width",
      syntax: "<length-percentage>"
    }),
    VarFit.FITS
  );
  assert.equal(
    cssVarFit({
      property: "display",
      syntax: "<length>"
    }),
    VarFit.UNFIT
  );
  assert.equal(
    cssVarFit({
      property: "border-radius",
      syntax: "*"
    }),
    VarFit.UNKNOWN
  );
  assert.equal(
    cssVarFit({
      property: "--own",
      syntax: "<color>"
    }),
    VarFit.UNKNOWN
  );
  assert.equal(
    cssVarFit({
      property: undefined,
      syntax: "<color>"
    }),
    VarFit.UNKNOWN
  );
});

test("what a browser takes is not reported: percentages of spacing, SVG numbers and keywords by name", () => {
  for (const [property, syntax, fit] of [
    ["letter-spacing", "<percentage>", VarFit.FITS],
    ["word-spacing", "<percentage>", VarFit.FITS],
    ["text-decoration-inset", "<percentage>", VarFit.FITS],
    ["cx", "<number>", VarFit.FITS],
    ["ry", "<integer>", VarFit.FITS],
    ["corner-shape", "<custom-ident>", VarFit.UNKNOWN],
    ["align-items", "<custom-ident>", VarFit.UNKNOWN],
    ["opacity", "<custom-ident>", VarFit.UNFIT],
    ["letter-spacing", "<color>", VarFit.UNFIT]
  ] as const) {
    assert.equal(
      cssVarFit({
        property,
        syntax
      }),
      fit,
      `${syntax} in ${property}`
    );
  }
});
