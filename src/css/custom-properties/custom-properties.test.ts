import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { cssValueTypesModule } from "#scripts/css-keywords/gen-css-value-types.ts";
import { cssVarCompletion } from "#src/css/custom-properties/completion.js";
import type { CssCustomProperty } from "#src/css/custom-properties/custom-property.js";
import { syntaxDataTypes } from "#src/css/custom-properties/data-types.js";
import { cssVarDiagnostics } from "#src/css/custom-properties/diagnostics.js";
import { cssVarFit, VarFit } from "#src/css/custom-properties/fit.js";
import { customPropertyPage } from "#src/css/custom-properties/page.js";
import { customPropertyPicture } from "#src/css/custom-properties/picture.js";
import { cssVarReferences } from "#src/css/custom-properties/references.js";

const PROPERTIES: readonly CssCustomProperty[] = [
  {
    name: "--accent-fill",
    syntax: "<color>",
    light: "#005fb8",
    dark: "#60cdff"
  },
  {
    name: "--corner",
    syntax: "<length>",
    light: "4px"
  },
  {
    name: "--anything",
    syntax: "*"
  },
  {
    name: "--padding",
    syntax: "<length>+",
    light: "4px 8px"
  }
];

function caretIn(marked: string) {
  return {
    text: marked.replace("|", ""),
    offset: marked.indexOf("|")
  };
}

test("the generated property types are those mdn-data gives", () => {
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

test("var( completion leaves out what does not fit and ranks what fits above what is unknown", () => {
  const { text, offset } = caretIn("a { border-radius: var(--|) }");
  const rows = cssVarCompletion({
    text,
    path: "a.css",
    offset,
    properties: PROPERTIES
  });
  assert.deepEqual(
    rows.map(({ label, priority }) => [label, priority]),
    [
      ["--corner", 1],
      ["--anything", -1],
      ["--padding", 1]
    ]
  );
  assert.equal(rows[0]?.replaceStart, text.indexOf("--"));
});

test("a completion row's page says the value, a hover leaves out the value its inline hint shows", () => {
  const corner: CssCustomProperty = {
    name: "--corner",
    syntax: "<length>{1,4}",
    light: "4px",
    dark: "8px"
  };
  const row = customPropertyPage({
    property: "border-radius",
    defined: corner
  });
  const hover = customPropertyPage({
    property: "border-radius",
    defined: corner,
    isAtHint: true
  });
  assert.match(row, /4px \| 8px/u);
  assert.doesNotMatch(hover, /4px \| 8px/u);
});

test("var( completion inside another function or a non-standard property offers everything as unknown", () => {
  for (const marked of ["a { border-radius: calc(var(|) * 2) }", "a { --own: var(|) }"]) {
    const { text, offset } = caretIn(marked);
    const rows = cssVarCompletion({
      text,
      path: "a.css",
      offset,
      properties: PROPERTIES
    });
    assert.equal(rows.length, PROPERTIES.length, marked);
    assert.ok(
      rows.every(({ priority }) => priority === -1),
      marked
    );
  }
});

test("a var() fallback is still a value of the declaration's property", () => {
  const { text, offset } = caretIn("a { border-radius: var(--corner, var(--|)) }");
  const labels = cssVarCompletion({
    text,
    path: "a.css",
    offset,
    properties: PROPERTIES
  }).map(({ label }) => label);
  assert.ok(!labels.includes("--accent-fill"));
});

test("no var( completion outside style or outside var(", () => {
  for (const [marked, path] of [
    ["a { color: |}", "a.css"],
    ["<p>var(--|</p>", "a.svelte"]
  ] as const) {
    const { text, offset } = caretIn(marked);
    assert.deepEqual(
      cssVarCompletion({
        text,
        path,
        offset,
        properties: PROPERTIES
      }),
      [],
      marked
    );
  }
});

test("one diagnostic on the name of each var() whose type the property does not take", () => {
  const text = `<style>
  a { border-radius: var(--accent-fill); color: var(--accent-fill); width: calc(var(--accent-fill)); }
</style>
<p style="border-radius: var(--accent-fill)"></p>`;
  const problems = cssVarDiagnostics({
    text,
    path: "a.svelte",
    properties: PROPERTIES
  });
  assert.equal(problems.length, 2);
  const [first] = problems;
  assert.equal(text.slice(first?.start, first?.end), "--accent-fill");
  assert.match(
    first?.message ?? "",
    /--accent-fill holds <color>, which border-radius does not take \(it takes <length>/u
  );
});

test("references carry the call's start, the property, the definition, the fit and the picture", () => {
  const text = "a { color: var(--accent-fill); margin: var(--nope); }";
  const [accent, unknown] = cssVarReferences({
    text,
    path: "a.css",
    properties: PROPERTIES
  });
  assert.equal(accent?.callStart, text.indexOf("var("));
  assert.equal(accent?.property, "color");
  assert.equal(accent?.fit, VarFit.FITS);
  assert.match(accent?.picture ?? "", /<svg/u);
  assert.equal(unknown?.defined, undefined);
  assert.equal(unknown?.picture, undefined);
});

test("a colour is a swatch over a checkerboard, split only when the two themes differ", () => {
  const split = customPropertyPicture({
    property: "color",
    defined: PROPERTIES[0] ?? { name: "" }
  });
  assert.match(split ?? "", /url\(#k\)/u);
  assert.equal(split?.match(/fill="rgba/gu)?.length, 2);
  const same = customPropertyPicture({
    property: "color",
    defined: {
      name: "--a",
      syntax: "<color>",
      light: "#fff",
      dark: "#ffffff"
    }
  });
  assert.equal(same?.match(/fill="rgba/gu)?.length, 1);
});

test("a length on a radius is a corner, lengths on a side shorthand a box, anything else nothing", () => {
  const corner = customPropertyPicture({
    property: "border-radius",
    defined: {
      name: "--r",
      syntax: "<length>",
      light: "4px"
    }
  });
  assert.match(corner ?? "", /<path d="M[^"]*A/u);
  const ownName = customPropertyPicture({
    property: "--control-corner-radius",
    defined: {
      name: "--control-corner-radius",
      syntax: "<length>",
      light: "4px"
    }
  });
  assert.match(ownName ?? "", /A/u);
  const box = customPropertyPicture({
    property: "padding",
    defined: {
      name: "--p",
      syntax: "<length>+",
      light: "4px 8px"
    }
  });
  assert.equal(box?.match(/<rect/gu)?.length, 5);
  assert.equal(
    customPropertyPicture({
      property: "width",
      defined: {
        name: "--w",
        syntax: "<length>",
        light: "4px"
      }
    }),
    undefined
  );
  assert.equal(
    customPropertyPicture({
      property: "color",
      defined: {
        name: "--x",
        syntax: "*",
        light: "red"
      }
    }),
    undefined
  );
});
