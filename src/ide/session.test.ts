import assert from "node:assert/strict";
import { test } from "node:test";

import { createFakeIde } from "#src/testing/fake-ide.js";

import { createReleaseScope, holdUntilStop, runForPluginLifetime, runInOwnScope, runningPlugin } from "./session.ts";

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

test("a part of its own is known to the one around it only while it holds something", async () => {
  const ide = await createFakeIde();
  const releases = globalThis.intellijSvelteIdeSession?.releases;
  assert.ok(releases);
  const before = releases.size;
  const ran: string[] = [];
  let letGo: (() => void) | undefined;
  const undo = runInOwnScope(() => {
    runInOwnScope(() => {
      letGo = holdUntilStop(() => ran.push("let go of"));
    });
  });
  assert.equal(releases.size, before + 1);
  assert.equal(undo.isHolding(), true);
  letGo?.();
  assert.equal(releases.size, before);
  assert.equal(undo.isHolding(), false);
  await ide.stop();
  assert.deepEqual(ran, []);
});

test("a part of its own is released with the one around it, also for what it held after an await", async () => {
  const ide = await createFakeIde();
  const ran: string[] = [];
  const around = createReleaseScope();
  const { promise, resolve } = Promise.withResolvers<void>();
  let late = Promise.resolve();
  around.run(() => {
    runInOwnScope(() => {
      late = promise.then(() => {
        holdUntilStop(() => ran.push("late"));
      });
    });
  });
  resolve();
  await late;
  assert.deepEqual(ran, []);
  around.release();
  assert.deepEqual(ran, ["late"]);
  await ide.stop();
  assert.deepEqual(ran, ["late"]);
});

test("what runs for the plugin's lifetime is told when the plugin stops, and not when the part that started it is replaced", async () => {
  const ide = await createFakeIde();
  const part = createReleaseScope();
  const signal = part.run(() => runForPluginLifetime(run => run.signal));
  part.release();
  assert.equal(signal.aborted, false);
  await ide.stop();
  assert.equal(signal.aborted, true);
});
