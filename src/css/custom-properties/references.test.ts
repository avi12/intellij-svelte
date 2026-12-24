import assert from "node:assert/strict";
import { test } from "node:test";

import type { CssCustomProperty } from "#src/css/custom-properties/custom-property.js";
import { cssVarDiagnostics } from "#src/css/custom-properties/diagnostics.js";
import { cssVarReferences } from "#src/css/custom-properties/references.js";

const NAMED: readonly CssCustomProperty[] = [
  {
    name: "--c",
    syntax: "<color>"
  },
  {
    name: "--space-1",
    syntax: "<length>"
  },
  {
    name: "--é",
    syntax: "<color>"
  }
];

test("a var() is found wherever CSS lets one be, with the property it stands for a value of", () => {
  for (const [text, expected] of [
    ["a{--space-2:var(--space-1)}", ["--space-1 --space-2"]],
    ['a{background:url("a.png") var(--c)}', ["--c background"]],
    ['a{font:1rem "Segoe UI", var(--c)}', ["--c font"]],
    ["a{ /* note: x */ border-radius:var(--c)}", ["--c border-radius"]],
    ["a{border-radius:/* ; */ var( --c )}", ["--c border-radius"]],
    ["a{color:VAR(--c)}", ["--c color"]],
    ["a{color:var(--é)}", ["--é color"]],
    ["a{top:if(style(--x: var(--c)): 1px; else: var(--space-1))}", ["--c undefined", "--space-1 top"]],
    ["a{top:env(safe-area-inset-top, var(--c))}", ["--c top"]],
    ["a{color:rgb(from var(--c) r g b)}", ["--c undefined"]],
    ["@container style(--x: var(--c)){a{top:0}}", ["--c undefined"]],
    ["a{content:'var(--c)'} /* var(--c) */", []]
  ] as const) {
    const found = cssVarReferences({
      text,
      path: "a.css",
      properties: NAMED
    });
    assert.deepEqual(
      found.map(({ name, property }) => `${name} ${property}`),
      expected,
      text
    );
    assert.ok(
      found.every(({ start, end, name, callStart }) => text.slice(start, end) === name && callStart < start),
      text
    );
  }
});

test("a comment before a declaration does not hide its mistake", () => {
  const [problem] = cssVarDiagnostics({
    text: "a{\n  /* a comment */\n  border-radius: var(--c);\n}",
    path: "a.css",
    properties: NAMED
  });
  assert.match(problem?.message ?? "", /--c holds <color>, which border-radius does not take/u);
});
