import assert from "node:assert/strict";
import { test } from "node:test";

import { EXTENSION_MODEL } from "#src/extensions/fixtures/model.js";
import { planExtension } from "#src/extensions/plan/plan-extension.js";
import { loadCachedModel } from "#src/metadata/loader.js";

import { CATALOG, CatalogStatus } from "./catalog.ts";
import { dummyAttributes, planSample } from "./sample.ts";
import { renderExtensionTypings } from "./typings.ts";

const IDE_MODEL = loadCachedModel("WS-263.7307.202");
const NEEDS_IDE_MODEL = {
  skip:
    IDE_MODEL === undefined
      ? "the model of WS-263.7307.202 is not cached: run `intellij-svelte metadata --ide <IDE>`"
      : false
};

test("the typings list the points an extension can be written for, with required and optional methods apart", () => {
  const text = renderExtensionTypings(EXTENSION_MODEL);
  assert.match(text, /^\/\/ Generated from the metadata model of XX-1\.2\.3\./u);
  assert.match(
    text,
    /"com\.intellij\.checker": ExtensionPoint<Required_demo_Checker, Optional_demo_Checker, Record<never, never>>;/u
  );
  assert.match(
    text,
    /interface Required_demo_Checker \{\n {2}readonly isReady: \(arg0: Handle<"com\.intellij\.openapi\.project\.Project">\) => MaybePromise<boolean>;\n {2}readonly getTitle: string \| \(\(\) => MaybePromise<string>\);/u
  );
  assert.match(
    text,
    /interface Optional_demo_Checker \{\n {2}readonly names\?: readonly string\[\] \| \(\(\) => MaybePromise<readonly string\[\]>\);\n {2}readonly level\?: string \| \(\(\) => MaybePromise<string>\);/u
  );
  assert.match(
    text,
    /"com\.intellij\.panel": ExtensionPoint<Required_demo_Listener, Optional_demo_Listener, \{ readonly id: string \}>;/u
  );
});

test("a point that cannot be implemented is not offered: internal, foreign, attribute-only, or with a method that cannot cross", () => {
  const text = renderExtensionTypings(EXTENSION_MODEL);
  for (const name of ["secret", "sealed", "data", "painter"]) {
    assert.doesNotMatch(text, new RegExp(`"com\\.intellij\\.${name}":`, "u"), name);
  }

  assert.doesNotMatch(text, /org\.other\.foreign/u);
  assert.match(text, /"com\.intellij\.worker"/u);
});

function planCatalogPoint(point: string) {
  assert.ok(IDE_MODEL);
  return planExtension({
    model: IDE_MODEL,
    extension: {
      point,
      implementation: {},
      options: {
        attributes: dummyAttributes({
          model: IDE_MODEL,
          name: point
        })
      }
    },
    id: "catalog",
    isStrict: false
  });
}

test("the catalog says what the planner says of each point", NEEDS_IDE_MODEL, () => {
  for (const { point, status } of CATALOG) {
    if (status === CatalogStatus.REFUSED) {
      assert.throws(() => planCatalogPoint(point), Error, point);
    } else {
      assert.doesNotThrow(() => planCatalogPoint(point), point);
    }
  }
});

test(
  "a sample of the IDE's own points plans into classes, and the rest is refused with a reason",
  NEEDS_IDE_MODEL,
  () => {
    assert.ok(IDE_MODEL);
    const results = planSample({
      model: IDE_MODEL,
      count: 40
    });
    const built = results.filter(result => "planned" in result);
    const refused = results.filter(result => "reason" in result);
    assert.equal(built.length, 40);
    assert.ok(refused.length >= 4);
    for (const result of refused) {
      assert.match(
        "reason" in result ? result.reason : "",
        /declared by|Internal|XML attributes only|every keystroke|concrete class|cannot be answered|must be implemented|needs the attribute|constructor needs|Kotlin internal/u,
        result.point
      );
    }

    const categories = new Set(built.map(result => result.category));
    assert.ok(categories.size >= 5, [...categories].join());
  }
);
