import assert from "node:assert/strict";
import { test } from "node:test";

import { z } from "zod";

import { defineExtension } from "#src/extensions/define.js";
import { Capability } from "#src/protocol/names/capability.js";

import { extensionKind } from "./extension.ts";

test("what an extension file says it needs reaches the build", () => {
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
      needs: ["index"]
    }
  );
  for (const exported of [extension, [extension]]) {
    assert.deepEqual(extensionKind.optionsSchema.parse(exported)[0]?.options?.needs, [Capability.INDEX]);
  }
  for (const needs of [["indx"], "index", true]) {
    const { error } = extensionKind.optionsSchema.safeParse({
      ...extension,
      options: {
        needs
      }
    });
    assert.ok(error, `needs: ${JSON.stringify(needs)} is taken`);
    // What the build prints after the file's name
    assert.match(z.prettifyError(error), /needs lists .*\["index"\].*leave it out[\s\S]*options\.needs/u);
  }
});
