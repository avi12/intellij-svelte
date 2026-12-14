import assert from "node:assert/strict";
import { test } from "node:test";

import { EditorMessageType } from "#src/protocol/areas/editor/editor.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { isProjectActive } from "./index.ts";

test("isProjectActive asks the host", async () => {
  const ide = await createFakeIde();
  ide.answer(EditorMessageType.IS_PROJECT_ACTIVE, () => false);
  assert.equal(await isProjectActive(), false);
  await ide.stop();
});
