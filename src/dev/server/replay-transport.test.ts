import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import type { Frame } from "#src/messaging/frame.js";
import { embedSurfaceId } from "#src/protocol/areas/editor/embeds.js";
import { MessageType } from "#src/protocol/names/message-type.js";
import { MemoryEnd } from "#src/transport/memory.js";

import { createReplayTransport } from "./replay-transport.ts";

function surfacesToldTo(received: unknown[]) {
  return {
    message(value: unknown) {
      received.push(value);
    },
    malformed() {},
    closed() {}
  };
}

test("a second run is told of the open tool windows, and of no embed of the run before", async () => {
  const [ideEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const transport = createReplayTransport({
    link: pluginEnd,
    onClosed() {}
  });
  const first: unknown[] = [];
  const stopFirst = transport.listen(surfacesToldTo(first));
  const opened = ["Todo", embedSurfaceId(0)];
  for (const [id, surface] of opened.entries()) {
    ideEnd.send({
      id,
      type: MessageType.SURFACE_OPENED,
      data: {
        surface
      },
      timestamp: 0
    });
  }

  await delay(0);
  assert.equal(first.length, opened.length);
  stopFirst();

  const second: unknown[] = [];
  transport.listen(surfacesToldTo(second));
  await delay(0);
  assert.equal(second.length, 1);
  assert.partialDeepStrictEqual(second[0], {
    type: MessageType.SURFACE_OPENED,
    data: {
      surface: "Todo"
    }
  });
});
