import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate as nextTick } from "node:timers/promises";

import type { Frame } from "#src/messaging/frame.js";
import { MemoryEnd } from "#src/transport/memory.js";

import { createCurrentTransport } from "./current-transport.ts";

function request(id: number) {
  const frame: Frame = {
    id,
    type: "ping",
    data: null,
    timestamp: 0
  };
  return frame;
}

test("a request waits for the edits before it, in order, while an answer passes at once", async () => {
  const [ide, link] = MemoryEnd.pair<Frame>();
  const pending: (() => void)[] = [];
  const transport = createCurrentTransport({
    link,
    sync() {
      const { promise, resolve } = Promise.withResolvers<undefined>();
      pending.push(() => resolve(undefined));
      return promise;
    }
  });
  const arrived: unknown[] = [];
  transport.listen({
    message: value => arrived.push(value),
    malformed: assert.fail,
    closed() {}
  });
  ide.send(request(1));
  ide.send(request(2));
  const answer: Frame = {
    id: 3,
    data: null
  };
  ide.send(answer);
  await nextTick();
  assert.deepEqual(arrived, [answer]);
  pending[1]?.();
  await nextTick();
  assert.deepEqual(arrived, [answer]);
  pending[0]?.();
  await nextTick();
  assert.deepEqual(arrived, [answer, request(1), request(2)]);
});

test("a request goes on once the wait is over, applied or not", async () => {
  const [ide, link] = MemoryEnd.pair<Frame>();
  const transport = createCurrentTransport({
    link,
    sync: () => Promise.withResolvers<undefined>().promise,
    limit: 1
  });
  const { promise, resolve } = Promise.withResolvers<unknown>();
  transport.listen({
    message: resolve,
    malformed: assert.fail,
    closed() {}
  });
  ide.send(request(1));
  assert.deepEqual(await promise, request(1));
});
