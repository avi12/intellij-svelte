import assert from "node:assert/strict";
import { test } from "node:test";

import { call } from "#src/bridge/calls/call.js";
import { connectIde, ideLink } from "#src/ide/connection.js";
import { BridgeMessageType } from "#src/protocol/areas/platform/bridge.js";
import { TerminalMessageType } from "#src/protocol/areas/ui/terminal.js";
import { createIdeLink } from "#src/protocol/link.js";
import { Capability } from "#src/protocol/names/capability.js";
import { MemoryEnd } from "#src/transport/memory.js";

import { CapabilityUnavailableError } from "./capability-error.ts";
import type * as CapabilityErrorModule from "./capability-error.ts";
import type { Frame } from "./frame.ts";
import { requestFrameSchema } from "./frame.ts";
import { MessagingError } from "./messaging.ts";

/** An IDE that fails every request with `failure`, spelled as the host's line is, and the link of the app to it. */
function connectToFailing(failure: Record<string, string>) {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  hostEnd.listen({
    message(value) {
      const { id } = requestFrameSchema.parse(value);
      hostEnd.send({
        id,
        ...failure
      });
    },
    malformed() {},
    closed() {}
  });
  connectIde(createIdeLink({ transport: pluginEnd }));
}

const CALLS = [
  {
    name: "a message",
    ask: () => ideLink().sendMessage(TerminalMessageType.LIST_TERMINALS)
  },
  {
    name: "a bridge call",
    ask: () =>
      call({
        kind: "root",
        member: "project"
      })
  }
];

for (const { name, ask } of CALLS) {
  test(`${name} that lacks a capability rejects with the one error that names it`, async () => {
    connectToFailing({
      error: "This plugin was built without the terminal",
      missing: "terminal"
    });
    await assert.rejects(ask, error => {
      assert(error instanceof CapabilityUnavailableError);
      assert.equal(error.capability, Capability.TERMINAL);
      assert.equal(error.message, "This plugin was built without the terminal");
      return true;
    });
    connectIde(null);
  });

  test(`${name} that fails for another reason, or for a capability not known here, keeps the reason`, async () => {
    for (const missing of [{}, { missing: "teleporter" }]) {
      connectToFailing({
        error: "boom",
        ...missing
      });
      await assert.rejects(ask, error => {
        assert(error instanceof MessagingError);
        assert(!(error instanceof CapabilityUnavailableError));
        assert.equal(error.message, "boom");
        return true;
      });
    }

    connectIde(null);
  });
}

test("a handler of the app that lacks a capability tells the host which", async () => {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  const app = createIdeLink({ transport: pluginEnd });
  app.onMessage(BridgeMessageType.BRIDGE_CALLBACK, () => {
    throw new CapabilityUnavailableError({ capability: "index" });
  });
  await assert.rejects(
    host.sendMessage(BridgeMessageType.BRIDGE_CALLBACK, {
      callbackId: 0,
      method: "run",
      args: []
    }),
    {
      name: "CapabilityUnavailableError",
      capability: "index",
      message: "the project has no index now"
    }
  );
});

test("the error is known across the copies of its module that a development run holds", async () => {
  const copy: typeof CapabilityErrorModule = await import(`./capability-error.ts?copy=${Date.now()}`);
  assert.notEqual(copy.CapabilityUnavailableError, CapabilityUnavailableError);
  const raised = new copy.CapabilityUnavailableError({ capability: "browser" });
  assert(raised instanceof CapabilityUnavailableError);
  assert(new CapabilityUnavailableError({ capability: "browser" }) instanceof copy.CapabilityUnavailableError);
  assert.equal(raised.capability, "browser");
  const others: unknown[] = [
    new Error("no"),
    "CapabilityUnavailableError",
    null,
    { name: "CapabilityUnavailableError" }
  ];
  for (const other of others) {
    assert(!(other instanceof CapabilityUnavailableError));
  }
});
