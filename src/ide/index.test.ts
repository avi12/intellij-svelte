import assert from "node:assert/strict";
import { test } from "node:test";

import { MessageType } from "#src/protocol/names/message-type.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { isProjectActive, showToolWindow } from "./index.ts";

test("showToolWindow and isProjectActive ask the host", async () => {
  const ide = await createFakeIde();
  const shown: string[] = [];
  ide.answer(MessageType.SHOW_TOOL_WINDOW, ({ data: { id } }) => {
    shown.push(id);
  });
  ide.answer(MessageType.IS_PROJECT_ACTIVE, () => false);
  await showToolWindow("Chat");
  assert.deepEqual(shown, ["Chat"]);
  assert.equal(await isProjectActive(), false);
  await ide.stop();
});
