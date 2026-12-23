import assert from "node:assert/strict";
import { getEventListeners } from "node:events";
import { test } from "node:test";
import { setImmediate as nextTick } from "node:timers/promises";

import { MemoryEnd } from "#src/transport/memory.js";

import type { Frame } from "./frame.ts";
import { requestFrameSchema } from "./frame.ts";
import type { MessagingOptions } from "./messaging.ts";
import { defineMessaging } from "./messaging.ts";

const CANCEL = "cancel";

/** The end under test, and the other end as bare frames, so the test says when and how each request is answered. */
function startEnds(options: MessagingOptions = {}) {
  const [otherEnd, ownEnd] = MemoryEnd.pair<Frame>();
  const received: {
    id: number;
    type: string;
    data: unknown;
  }[] = [];
  otherEnd.listen({
    message(value) {
      const { id, type, data } = requestFrameSchema.parse(value);
      received.push({
        id,
        type,
        data
      });
    },
    malformed() {},
    closed() {}
  });
  return {
    messaging: defineMessaging<{ read(path: string): string }>({
      transport: ownEnd,
      cancelMessage: CANCEL,
      ...options
    }),
    otherEnd,
    received
  };
}

test("an abort tells the other end once which request to stop, and rejects with the reason", async () => {
  const { messaging, received } = startEnds();
  const editing = new AbortController();
  const reading = messaging.sendMessage("read", "/a.txt", { signal: editing.signal });
  const reason = new Error("the user typed on");
  editing.abort(reason);
  await assert.rejects(reading, reason);
  await nextTick();
  const [read, cancel, ...rest] = received;
  assert.equal(read?.type, "read");
  assert.equal(cancel?.type, CANCEL);
  assert.deepEqual(cancel?.data, { requestId: read?.id });
  assert.deepEqual(rest, []);
  assert.equal(getEventListeners(editing.signal, "abort").length, 0);
});

test("an answer that crosses the abort goes to onLateAnswer, once, and a failure goes nowhere", async () => {
  const { messaging, otherEnd, received } = startEnds();
  const late: string[] = [];
  const editing = new AbortController();
  const options = {
    signal: editing.signal,
    onLateAnswer(answer: string) {
      late.push(answer);
    }
  };
  const reading = Promise.allSettled([
    messaging.sendMessage("read", "/a.txt", options),
    messaging.sendMessage("read", "/b.txt", options)
  ]);
  await nextTick();
  editing.abort(new Error("enough"));
  const [first, second] = received;
  assert(first && second);
  for (let turn = 0; turn < 2; turn++) {
    otherEnd.send({
      id: first.id,
      response: "text"
    });
    otherEnd.send({
      id: second.id,
      error: "cancelled"
    });
  }
  await nextTick();
  assert.deepEqual(
    (await reading).map(({ status }) => status),
    ["rejected", "rejected"]
  );
  assert.deepEqual(late, ["text"]);
});

test("a late answer nobody can let go of is reported, not thrown at the transport", async () => {
  const errors: string[] = [];
  const { messaging, otherEnd, received } = startEnds({ onError: ({ message }) => errors.push(message) });
  const editing = new AbortController();
  const reading = messaging.sendMessage("read", "/a.txt", {
    signal: editing.signal,
    onLateAnswer() {
      throw new Error("no such handle");
    }
  });
  await nextTick();
  editing.abort(new Error("enough"));
  await assert.rejects(reading, /enough/u);
  otherEnd.send({
    id: received[0]?.id ?? 0,
    response: "text"
  });
  await nextTick();
  assert.deepEqual(errors, ["no such handle"]);
});

test("a run that ends can still give up what it asked", async () => {
  const { messaging, received } = startEnds();
  const editing = new AbortController();
  const reading = messaging.sendMessage("read", "/a.txt", { signal: editing.signal });
  await nextTick();
  messaging.drain();
  editing.abort(new Error("the run ended"));
  await assert.rejects(reading, /the run ended/u);
  await nextTick();
  assert.deepEqual(
    received.map(({ type }) => type),
    ["read", CANCEL]
  );
});

test("a signal keeps no listener once its message is answered, and one that aborted already sends nothing", async () => {
  const { messaging, otherEnd, received } = startEnds();
  const { signal } = new AbortController();
  const reading = messaging.sendMessage("read", "/a.txt", { signal });
  await nextTick();
  otherEnd.send({
    id: received[0]?.id ?? 0,
    response: "text"
  });
  assert.equal(await reading, "text");
  assert.equal(getEventListeners(signal, "abort").length, 0);
  await assert.rejects(messaging.sendMessage("read", "/a.txt", { signal: AbortSignal.abort(new Error("too late")) }), {
    message: "too late"
  });
  await nextTick();
  assert.equal(received.length, 1);
});
