import assert from "node:assert/strict";
import { test } from "node:test";

import { declarativeSchema } from "#src/manifest/declarative.js";
import { FIXTURE_MODEL } from "#src/manifest/fixtures/model.js";

import { mergeModels } from "./merge.ts";

const OTHER = {
  ...FIXTURE_MODEL,
  build: "IU-9.9.9",
  extensionPoints: FIXTURE_MODEL.extensionPoints.map(point => ({
    ...point,
    name: point.name === "com.intellij.note" ? "com.intellij.ideaNote" : point.name,
    uses: 100
  }))
};

test("a merged model holds every point once, the first IDE winning, and marks what only another has", () => {
  const merged = mergeModels([FIXTURE_MODEL, OTHER]);
  const names = merged.extensionPoints.map(point => point.name);

  assert.equal(merged.build, `${FIXTURE_MODEL.build}+IU-9.9.9`);
  assert.equal(new Set(names).size, names.length);
  assert.equal(names.length, FIXTURE_MODEL.extensionPoints.length + 1);
  assert.equal(merged.extensionPoints.find(point => point.name === "com.intellij.ideaNote")?.onlyIn, "IU");
  assert.equal(
    merged.extensionPoints.some(point => point.name !== "com.intellij.ideaNote" && point.uses === 100),
    false
  );
});

test("one model merges to itself", () => {
  assert.equal(mergeModels([FIXTURE_MODEL]), FIXTURE_MODEL);
});

test("declarative accepts a point only IntelliJ IDEA has", () => {
  assert.equal(
    declarativeSchema.safeParse({
      extensions: {
        "com.intellij.repositoryLibrary": []
      }
    }).success,
    true
  );
});
