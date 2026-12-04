import assert from "node:assert/strict";
import { test } from "node:test";

import { createFakeIde } from "#src/testing/fake-ide.js";

import { holdUntilStop } from "./session.ts";

test("what is held runs when the plugin stops, unless it was let go of", async () => {
  const ide = await createFakeIde();
  const ran: string[] = [];
  holdUntilStop(() => ran.push("kept"));
  holdUntilStop(() => ran.push("let go"))();
  await ide.stop();
  assert.deepEqual(ran, ["kept"]);
});
