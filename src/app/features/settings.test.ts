import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import Counter from "#src/app/fixtures/Counter.svelte";
import { runPlugin } from "#src/app/run-plugin.js";
import type { Frame } from "#src/messaging/frame.js";
import { SessionMessageType } from "#src/protocol/areas/platform/session.js";
import { RenderingMessageType } from "#src/protocol/areas/ui/rendering.js";
import { createIdeLink } from "#src/protocol/link.js";
import { PROTOCOL_VERSION } from "#src/protocol/names/message-type.js";
import type { Operation } from "#src/protocol/names/ops.js";
import { OpKind } from "#src/protocol/names/ops.js";
import { MemoryEnd } from "#src/transport/memory.js";

import { settingsPagesFeature } from "./settings.ts";

const SURFACE = "settings:general";

test("a settings page mounts when the host shows it and is disposed of when the dialog closes", async () => {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  const ops: Operation[] = [];
  const roots: (string | undefined)[] = [];
  host.onMessage(SessionMessageType.HELLO, () => ({ version: PROTOCOL_VERSION }));
  host.onMessage(RenderingMessageType.COMMIT, ({ data }) => {
    ops.push(...data.ops);

    if (data.root) {
      roots.push(data.root.surface);
    }
  });
  const stop = await runPlugin({
    features: [settingsPagesFeature({ [SURFACE]: Counter })],
    transport: pluginEnd,
    onClosed() {}
  });
  await host.sendMessage(RenderingMessageType.SURFACE_OPENED, { surface: SURFACE });
  await delay(0);
  assert.ok(roots.includes(SURFACE));
  const created = ops.filter(operation => operation.op === OpKind.CREATE).length;
  assert.ok(created > 0);

  await host.sendMessage(RenderingMessageType.SURFACE_CLOSED, { surface: SURFACE });
  await delay(0);
  assert.equal(ops.filter(operation => operation.op === OpKind.DISPOSE).length, created);
  await assert.rejects(host.sendMessage(RenderingMessageType.SURFACE_OPENED, { surface: "settings:other" }));
  stop();
});
