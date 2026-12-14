import assert from "node:assert/strict";
import { test } from "node:test";

import { connectIde } from "#src/ide/connection.js";
import { startSession } from "#src/ide/session.js";
import type { Frame } from "#src/messaging/frame.js";
import { type BridgeCall, ValueTag } from "#src/protocol/areas/platform/bridge.js";
import { BridgeMessageType } from "#src/protocol/areas/platform/bridge.js";
import { createIdeLink } from "#src/protocol/link.js";
import { MemoryEnd } from "#src/transport/memory.js";

import { bridge } from "./index.ts";

test("the IDE calls an interface the app implements, and the app's bridge calls carry the invocation", async () => {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  const calls: {
    call: BridgeCall;
    invocationId?: number | undefined;
  }[] = [];
  connectIde(createIdeLink({ transport: pluginEnd }));
  const endSession = startSession({} as never);
  host.onMessage(BridgeMessageType.BRIDGE_CALL, ({ data }) => {
    calls.push(data);
    return { value: "name" };
  });

  const processor = bridge.implement("x.Processor", async () => {
    await bridge.call({
      kind: "root",
      member: "project"
    });
    return true;
  });
  await bridge.call({
    kind: "static",
    class: "x.Index",
    member: "process",
    args: [processor]
  });
  const wire = calls[0]?.call.args?.[0] as Record<string, number>;
  const callbackId = wire[ValueTag.CALLBACK] ?? 0;
  const answer = await host.sendMessage(BridgeMessageType.BRIDGE_CALLBACK, {
    callbackId,
    method: "process",
    args: [],
    invocationId: 4
  });

  assert.deepEqual(wire, {
    [ValueTag.CALLBACK]: callbackId,
    [ValueTag.CLASS]: "x.Processor"
  });
  assert.deepEqual(answer, { value: true });
  assert.equal(calls[1]?.invocationId, 4);

  bridge.release(processor);
  const released = await host.sendMessage(BridgeMessageType.BRIDGE_CALLBACK, {
    callbackId,
    method: "process",
    args: []
  });
  assert.deepEqual(released, { value: null });
  endSession();
  connectIde(null);
});
