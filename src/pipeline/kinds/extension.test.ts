import assert from "node:assert/strict";
import { test } from "node:test";

import { defineExtension } from "#src/extensions/define.js";

import { extensionKind } from "./extension.ts";

test("what an extension file says about the index reaches the build", () => {
  const extension = defineExtension(
    "com.intellij.testCreator",
    {
      isAvailable: () => true,
      createTest() {}
    },
    {
      attributes: {
        language: "JavaScript"
      },
      needsIndex: true
    }
  );
  const parsed = extensionKind.optionsSchema.parse([extension]);
  assert.equal([parsed].flat()[0]?.options?.needsIndex, true);
  assert.throws(
    () =>
      extensionKind.optionsSchema.parse({
        ...extension,
        options: {
          needsIndex: "yes"
        }
      }),
    /needsIndex/u
  );
});
