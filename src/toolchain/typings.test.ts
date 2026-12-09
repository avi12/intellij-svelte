import assert from "node:assert/strict";
import { test } from "node:test";

import { CATALOG, CatalogStatus } from "#src/extensions/catalog.js";
import { EXTENSION_MODEL } from "#src/extensions/fixtures/model.js";
import { loadCachedModel } from "#src/metadata/loader.js";

import { dummyAttributes, planExtension, planSample, renderExtensionTypings } from "./extensions.ts";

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

test("a point that cannot be implemented is not offered: internal, sealed, attribute-only", () => {
  const text = renderExtensionTypings(EXTENSION_MODEL);
  for (const name of ["secret", "sealed", "data"]) {
    assert.doesNotMatch(text, new RegExp(`"com\\.intellij\\.${name}":`, "u"), name);
  }

  assert.match(text, /"org\.other\.foreign"/u);
  assert.match(text, /"com\.intellij\.worker"/u);
  assert.match(text, /"com\.intellij\.painter":/u);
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
    const built = results.filter(result => result.planned !== undefined);
    const refused = results.filter(result => result.reason !== undefined);
    assert.equal(built.length, 40);
    assert.ok(refused.length >= 4);
    for (const result of refused) {
      assert.match(
        result.reason ?? "",
        /Internal|XML attributes only|every keystroke|concrete class|cannot be answered|must be implemented|needs the attribute|constructor needs|Kotlin internal|Kotlin signature the model cannot show/u,
        result.point
      );
    }

    const categories = new Set(built.map(result => result.category));
    assert.ok(categories.size >= 5, [...categories].join());
  }
);
