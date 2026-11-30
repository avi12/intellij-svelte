import assert from "node:assert/strict";
import { test } from "node:test";

import { createFakeIde } from "#src/testing/fake-ide.js";

import { onStop } from "./session.ts";

test("onStop runs when the plugin stops, unless it was let go of", async () => {
  const ide = await createFakeIde();
  const ran: string[] = [];
  onStop(() => ran.push("kept"));
  onStop(() => ran.push("let go"))();
  await ide.stop();
  assert.deepEqual(ran, ["kept"]);
});
