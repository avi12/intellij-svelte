import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { requestFrameSchema } from "#src/messaging/frame.js";
import type { Frame } from "#src/messaging/frame.js";
import { defineMessaging } from "#src/messaging/messaging.js";
import { CustomEditorsMessageType } from "#src/protocol/areas/editor/custom-editors.js";
import { embedSurfaceId } from "#src/protocol/areas/editor/embeds.js";
import { SessionMessageType } from "#src/protocol/areas/platform/session.js";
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

test("a run that stops with a request in flight still gets its answer, after the next run started", async () => {
  const [ideEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const transport = createReplayTransport({
    link: pluginEnd,
    onClosed() {}
  });
  const asked: number[] = [];
  ideEnd.listen({
    message(value) {
      const request = requestFrameSchema.safeParse(value);
      if (request.success) {
        asked.push(request.data.id);
      }
    },
    malformed() {},
    closed() {}
  });
  const ids = { last: 0 };
  function nextId() {
    ids.last += 1;
    return ids.last;
  }

  const first = defineMessaging<{ load(clip: string): string }>({
    transport,
    nextId
  });
  const loading = first.sendMessage("load", "intro");
  first.drain();
  const second = defineMessaging<{ load(clip: string): string }>({
    transport,
    nextId
  });
  const loadingAgain = second.sendMessage("load", "outro");
  await delay(0);
  const [firstId = 0, secondId = 0] = asked;
  assert.notEqual(firstId, secondId);
  ideEnd.send({
    id: secondId,
    response: "outro loaded"
  });
  ideEnd.send({
    id: firstId,
    response: "intro loaded"
  });
  assert.equal(await loading, "intro loaded");
  assert.equal(await loadingAgain, "outro loaded");
});

test("a second run is told the IDE's last theme and environment, which the IDE says only once", async () => {
  const [ideEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const transport = createReplayTransport({
    link: pluginEnd,
    onClosed() {}
  });
  const stopFirst = transport.listen(surfacesToldTo([]));
  const told = [
    {
      type: SessionMessageType.THEME_CHANGED,
      data: {
        isDark: false
      }
    },
    {
      type: SessionMessageType.THEME_CHANGED,
      data: {
        isDark: true
      }
    },
    {
      type: SessionMessageType.ENVIRONMENT_CHANGED,
      data: {
        locale: "en"
      }
    }
  ];
  for (const [id, message] of told.entries()) {
    ideEnd.send({
      id,
      ...message,
      timestamp: 0
    });
  }

  await delay(0);
  stopFirst();

  const second: unknown[] = [];
  transport.listen(surfacesToldTo(second));
  await delay(0);
  assert.equal(second.length, 2);
  assert.partialDeepStrictEqual(second[0], told[1]);
  assert.partialDeepStrictEqual(second[1], told[2]);
});
