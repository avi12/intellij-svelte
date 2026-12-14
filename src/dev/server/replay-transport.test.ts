import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import type { Frame } from "#src/messaging/frame.js";
import { CustomEditorsMessageType } from "#src/protocol/areas/editor/custom-editors.js";
import { embedSurfaceId } from "#src/protocol/areas/editor/embeds.js";
import { RenderingMessageType } from "#src/protocol/areas/ui/rendering.js";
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
      type: RenderingMessageType.SURFACE_OPENED,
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
    type: RenderingMessageType.SURFACE_OPENED,
    data: {
      surface: "Todo"
    }
  });
});

test("a second run is told which file each open editor tab shows, before the tab itself", async () => {
  const [ideEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const transport = createReplayTransport({
    link: pluginEnd,
    onClosed() {}
  });
  const stopFirst = transport.listen(surfacesToldTo([]));
  const surface = "editor:table:1";
  const said = [
    {
      type: CustomEditorsMessageType.CUSTOM_EDITOR_FILE,
      data: {
        surface,
        path: "/a.csv"
      }
    },
    {
      type: RenderingMessageType.SURFACE_OPENED,
      data: {
        surface
      }
    }
  ];
  for (const [id, request] of said.entries()) {
    ideEnd.send({
      ...request,
      id,
      timestamp: 0
    });
  }

  await delay(0);
  stopFirst();

  const second: unknown[] = [];
  transport.listen(surfacesToldTo(second));
  await delay(0);
  assert.equal(second.length, said.length);
  for (const [index, request] of said.entries()) {
    assert.partialDeepStrictEqual(second[index], request);
  }
});
