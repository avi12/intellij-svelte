import assert from "node:assert/strict";
import { test } from "node:test";

import { MessageType } from "#src/protocol/names/message-type.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { isProjectActive } from "./index.ts";

test("isProjectActive asks the host", async () => {
  const ide = await createFakeIde();
  ide.answer(MessageType.IS_PROJECT_ACTIVE, () => false);
  assert.equal(await isProjectActive(), false);
  await ide.stop();
});
