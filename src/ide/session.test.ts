import assert from "node:assert/strict";
import { test } from "node:test";

import { createFakeIde } from "#src/testing/fake-ide.js";

import { holdUntilStop, runningPlugin } from "./session.ts";

test("what is held runs when the plugin stops, unless it was let go of", async () => {
  const ide = await createFakeIde();
  const ran: string[] = [];
  holdUntilStop(() => ran.push("kept"));
  holdUntilStop(() => ran.push("let go"))();
  await ide.stop();
  assert.deepEqual(ran, ["kept"]);
});

test("a second copy of the module, as a dev swap loads, finds the plugin that runs", async () => {
  const ide = await createFakeIde();
  const copy = await import(`./session.ts?copy=${Date.now()}`);
  const ran: string[] = [];
  copy.holdUntilStop(() => ran.push("held by the copy"));

  assert.equal(copy.runningPlugin(), runningPlugin());
  await ide.stop();
  assert.deepEqual(ran, ["held by the copy"]);
});
