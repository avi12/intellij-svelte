import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ModuleFormat } from "#src/dev/native/module-format.js";

import { runLiving } from "./paths/living-development.ts";
import { SourceKind } from "./paths/sources.ts";
import { EDITED_WORD, FIRST_WORD, LIVING_CLASSES } from "./syntax/living.ts";

// An object that lives over an edit of its class runs the new code, whatever part of the class was edited.

describe("an object made before an edit of its class runs the new code", { concurrency: 2 }, () => {
  for (const format of Object.values(ModuleFormat)) {
    for (const extension of [SourceKind.JAVASCRIPT, SourceKind.RUNES_JAVASCRIPT]) {
      it(`in the ${format} format, in a ${extension} file`, async () => {
        const answers = await runLiving({
          format,
          extension
        });
        const wanted = LIVING_CLASSES.map(({ title, isStateKept }) => [
          title,
          [
            [FIRST_WORD, FIRST_WORD],
            [isStateKept ? FIRST_WORD : EDITED_WORD, EDITED_WORD]
          ]
        ]);
        assert.deepEqual(answers, Object.fromEntries(wanted));
      });
    }
  }
});
