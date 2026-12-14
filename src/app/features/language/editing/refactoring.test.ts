import assert from "node:assert/strict";
import { test } from "node:test";

import { DOCUMENT, PROVIDER, startFakeHost } from "#src/app/features/language/tests/fixtures.js";
import { RefactoringAction } from "#src/protocol/areas/language/editing/refactoring.js";
import { RefactoringMessageType } from "#src/protocol/areas/language/editing/refactoring.js";

import { refactoringFeature } from "./refactoring.ts";

const REQUEST = {
  provider: PROVIDER,
  ...DOCUMENT,
  offset: 4,
  start: 4,
  end: 9,
  name: "greeting",
  action: RefactoringAction.EXTRACT_VARIABLE
};

test("each refactoring goes to its own function, and one the entrypoint lacks changes nothing", async () => {
  const { host, stop } = await startFakeHost([
    refactoringFeature({
      [PROVIDER]: {
        extractVariable: ({ start, end, name }) => [
          {
            start,
            end,
            text: name
          }
        ]
      }
    })
  ]);
  assert.deepEqual(await host.sendMessage(RefactoringMessageType.REFACTOR, REQUEST), {
    edits: [
      {
        start: 4,
        end: 9,
        text: "greeting"
      }
    ]
  });
  assert.deepEqual(
    await host.sendMessage(RefactoringMessageType.REFACTOR, {
      ...REQUEST,
      action: RefactoringAction.INLINE
    }),
    { edits: [] }
  );
  stop();
});
