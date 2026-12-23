import assert from "node:assert/strict";
import { getEventListeners } from "node:events";
import { test } from "node:test";

import { untilAborted } from "./abort.ts";

test("the work's result comes back, with or without a signal, and the signal keeps no listener", async () => {
  const { signal } = new AbortController();
  assert.equal(
    await untilAborted({
      work: Promise.resolve(1),
      signal: undefined
    }),
    1
  );
  assert.equal(
    await untilAborted({
      work: Promise.resolve(2),
      signal
    }),
    2
  );
  assert.equal(getEventListeners(signal, "abort").length, 0);
});

test("an abort rejects with its reason and tells the other side once", async () => {
  const controller = new AbortController();
  const told: string[] = [];
  const waiting = untilAborted({
    work: new Promise<never>(() => {}),
    signal: controller.signal,
    onAbort() {
      told.push("stop");
    }
  });
  const reason = new Error("not needed any more");
  controller.abort(reason);
  await assert.rejects(waiting, reason);
  assert.deepEqual(told, ["stop"]);
  assert.equal(getEventListeners(controller.signal, "abort").length, 0);
});
