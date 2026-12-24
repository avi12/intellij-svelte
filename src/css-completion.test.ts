import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { z } from "zod";

import { cssProperties, cssPseudoClasses } from "#scripts/web-types/css-contributions.ts";
import { declarationProblem } from "#src/css/catalog.js";

// The editor completes only what the CSS engine understands: the registry is the source, the files are generated.

const UNSUPPORTED_PROPERTY = "flow";

const webTypesSchema = z.object({
  contributions: z.object({
    css: z.object({
      properties: z.array(
        z.object({
          name: z.string(),
          values: z.array(z.string())
        })
      ),
      "pseudo-classes": z.array(z.object({ name: z.string() }))
    })
  })
});

function webTypesCss() {
  return webTypesSchema.parse(JSON.parse(readFileSync("web-types.json", "utf8"))).contributions.css;
}

test("every property of the registry is in web-types with its values", () => {
  const listed = new Map(webTypesCss().properties.map(({ name, values }) => [name, values]));
  const properties = cssProperties();
  assert.ok(properties.length > 0);
  for (const { name, values } of properties) {
    const problem = declarationProblem({
      property: name,
      value: ""
    });
    assert.doesNotMatch(problem ?? "", /is not supported \(the README/u, `${name} is not in the registry`);
    assert.deepEqual(listed.get(name), values, name);
    assert.ok(values.includes("var()"), `${name} takes var()`);
  }
});

test("a property the engine does not support is not offered", () => {
  const problem = declarationProblem({
    property: UNSUPPORTED_PROPERTY,
    value: "left"
  });
  assert.match(problem ?? "", /is not supported/u);
  assert.ok(!webTypesCss().properties.some(({ name }) => name === UNSUPPORTED_PROPERTY));
});

test("the pseudo-classes are the selector parser's", () => {
  assert.deepEqual(
    webTypesCss()["pseudo-classes"].map(({ name }) => name),
    cssPseudoClasses().map(({ name }) => name)
  );
  assert.ok(cssPseudoClasses().length > 0);
});

test("a kind of value is not offered as a word", () => {
  const byName = new Map(cssProperties().map(property => [property.name, property.values]));
  assert.deepEqual(byName.get("order"), ["var()"]);
  assert.deepEqual(byName.get("aspect-ratio"), ["auto", "var()"]);
  assert.ok(!byName.get("width")?.includes("length"));
});

test("colors offer light-dark() and keywords are completion items", () => {
  const byName = new Map(cssProperties().map(property => [property.name, property.values]));
  assert.ok(byName.get("color")?.includes("light-dark()"));
  assert.deepEqual(byName.get("display")?.slice(0, 4), ["block", "inline", "inline-block", "flex"]);
});
