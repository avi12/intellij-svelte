import assert from "node:assert/strict";
import { getEventListeners } from "node:events";
import { test } from "node:test";

import { IndexesMessageType } from "#src/protocol/areas/navigation/indexes.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { allIndexKeys, IndexUnavailableError, queryIndex } from "./indexes.ts";

const FOUND_KEYS = {
  hasIndex: true as const,
  keys: ["Setup"]
};

/** An IDE that answers every key request with `answer` and keeps the limits it was asked with. */
async function ideWithKeys(answer: () => Promise<typeof FOUND_KEYS> | typeof FOUND_KEYS) {
  const limits: (number | null)[] = [];
  const ide = await createFakeIde();
  ide.answer(IndexesMessageType.ALL_INDEX_KEYS, ({ data: { timeoutMs } }) => {
    limits.push(timeoutMs);
    return answer();
  });
  return {
    ide,
    limits
  };
}

test("a call waits a minute unless it says otherwise, and Infinity has no limit", async () => {
  const { ide, limits } = await ideWithKeys(() => FOUND_KEYS);
  await allIndexKeys("headings");
  await allIndexKeys("headings", { timeoutMs: 0 });
  await allIndexKeys("headings", { timeoutMs: 1.5 });
  await allIndexKeys("headings", { timeoutMs: Infinity });
  assert.deepEqual(limits, [60_000, 0, 2, null]);
  await ide.stop();
});

test("queryIndex passes its key and its options on", async () => {
  const ide = await createFakeIde();
  const asked: unknown[] = [];
  ide.answer(IndexesMessageType.QUERY_INDEX, ({ data }) => {
    asked.push(data);
    return {
      hasIndex: true,
      occurrences: []
    };
  });
  await queryIndex("headings", "Setup", { timeoutMs: 5 });
  await queryIndex("headings", undefined, { timeoutMs: 0 });
  assert.deepEqual(asked, [
    {
      name: "headings",
      key: "Setup",
      timeoutMs: 5
    },
    {
      name: "headings",
      timeoutMs: 0
    }
  ]);
  await ide.stop();
});

test("a limit that is no duration is refused before the IDE is asked", async () => {
  const { ide, limits } = await ideWithKeys(() => FOUND_KEYS);
  for (const timeoutMs of [-1, NaN]) {
    await assert.rejects(allIndexKeys("headings", { timeoutMs }), {
      name: "RangeError",
      message: new RegExp(`timeoutMs is ${timeoutMs}`, "u")
    });
  }

  assert.deepEqual(limits, []);
  await ide.stop();
});

test("a signal ends the wait with its reason, and a late answer goes nowhere", async () => {
  const late = Promise.withResolvers<typeof FOUND_KEYS>();
  const { ide, limits } = await ideWithKeys(() => late.promise);
  const editing = new AbortController();
  const waiting = allIndexKeys("headings", { signal: editing.signal });
  editing.abort(new Error("the user typed on"));
  await assert.rejects(waiting, /the user typed on/u);
  assert.equal(getEventListeners(editing.signal, "abort").length, 0);
  late.resolve(FOUND_KEYS);
  await ide.settle();
  assert.equal(limits.length, 1);
  await assert.rejects(allIndexKeys("headings", { signal: editing.signal }), /the user typed on/u);
  assert.equal(limits.length, 1);
  await ide.stop();
});

test("a signal that never aborts changes nothing and keeps no listener", async () => {
  const { ide } = await ideWithKeys(() => FOUND_KEYS);
  ide.answer(IndexesMessageType.QUERY_INDEX, () => ({ hasIndex: false }));
  const { signal } = new AbortController();
  assert.deepEqual(await allIndexKeys("headings", { signal }), FOUND_KEYS.keys);
  await assert.rejects(queryIndex("headings", undefined, { signal }), IndexUnavailableError);
  assert.equal(getEventListeners(signal, "abort").length, 0);
  await ide.stop();
});
