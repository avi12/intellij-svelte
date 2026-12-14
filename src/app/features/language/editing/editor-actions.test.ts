import assert from "node:assert/strict";
import { test } from "node:test";

import { DOCUMENT, PROVIDER, startFakeHost } from "#src/app/features/language/tests/fixtures.js";
import { EditorAction } from "#src/protocol/areas/language/editing/editor-actions.js";
import { EditorActionsMessageType } from "#src/protocol/areas/language/editing/editor-actions.js";

import { editorActionsFeature } from "./editor-actions.ts";

const AT_CARET = {
  provider: PROVIDER,
  ...DOCUMENT,
  offset: 3
};

test("editorRanges answers both lists in one round trip, empty for a hook the provider lacks", async () => {
  const { host, stop } = await startFakeHost([
    editorActionsFeature({
      [PROVIDER]: {
        statements: () => [
          {
            start: 0,
            end: 2
          }
        ]
      }
    })
  ]);
  assert.deepEqual(
    await host.sendMessage(EditorActionsMessageType.EDITOR_RANGES, {
      provider: PROVIDER,
      ...DOCUMENT
    }),
    {
      selection: [],
      statements: [
        {
          start: 0,
          end: 2
        }
      ]
    }
  );
  stop();
});

test("editorAction runs the hook its action names: edits alone, an answer with a caret, or nothing", async () => {
  const pasted: unknown[] = [];
  const { host, stop } = await startFakeHost([
    editorActionsFeature({
      [PROVIDER]: {
        joinLines: ({ offset }) => [
          {
            start: offset,
            end: offset + 1,
            text: ""
          }
        ],
        smartEnter: () => ({
          edits: [],
          caret: 1
        }),
        paste(event) {
          pasted.push(event);
        }
      }
    })
  ]);
  function ask(action: EditorAction) {
    return host.sendMessage(EditorActionsMessageType.EDITOR_ACTION, {
      ...AT_CARET,
      action,
      pasted: "ab",
      start: 1
    });
  }

  assert.deepEqual(await ask(EditorAction.JOIN_LINES), {
    edits: [
      {
        start: 3,
        end: 4,
        text: ""
      }
    ]
  });
  assert.deepEqual(await ask(EditorAction.SMART_ENTER), {
    edits: [],
    caret: 1
  });
  assert.deepEqual(await ask(EditorAction.PASTE), { edits: [] });
  assert.partialDeepStrictEqual(pasted, [
    {
      pasted: "ab",
      start: 1,
      offset: 3
    }
  ]);
  stop();
});
