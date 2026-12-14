import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import type { Frame } from "#src/messaging/frame.js";
import { SessionMessageType } from "#src/protocol/areas/platform/session.js";
import { RenderingMessageType } from "#src/protocol/areas/ui/rendering.js";
import { createIdeLink } from "#src/protocol/link.js";
import { PROTOCOL_VERSION } from "#src/protocol/names/message-type.js";
import type { Operation } from "#src/protocol/names/ops.js";
import { OpKind } from "#src/protocol/names/ops.js";
import { Tag } from "#src/protocol/names/tag.js";
import { MemoryEnd } from "#src/transport/memory.js";

import Counter from "./fixtures/Counter.svelte";
import { ProtocolVersionError, runPlugin } from "./run-plugin.ts";

const SURFACE = "Counter";

async function startFakeHost() {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  const ops: Operation[] = [];
  let rootId = -1;
  host.onMessage(SessionMessageType.HELLO, () => ({ version: PROTOCOL_VERSION }));
  host.onMessage(RenderingMessageType.COMMIT, ({ data }) => {
    ops.push(...data.ops);
    rootId = data.root?.id ?? rootId;
  });
  const stop = await runPlugin({
    toolWindows: {
      [SURFACE]: Counter
    },
    transport: pluginEnd,
    onClosed() {}
  });
  await host.sendMessage(RenderingMessageType.SURFACE_OPENED, { surface: SURFACE });
  await delay(0);
  return {
    host,
    ops,
    stop,
    rootId: () => rootId
  };
}

function idOf({ ops, tag }: { ops: readonly Operation[]; tag: Tag }) {
  const created = ops.find(operation => operation.op === OpKind.CREATE && operation.tag === tag);
  assert.ok(created, `no ${tag} was created`);
  return created.id;
}

function textsOf({ ops, id }: { ops: readonly Operation[]; id: number }) {
  return ops.flatMap(operation => {
    const isTextOfId = operation.op === OpKind.SET && operation.id === id && operation.name === "text";
    return isTextOfId ? [operation.value] : [];
  });
}

test("a mounted component becomes create, set and children operations under its surface", async () => {
  const { ops, stop, rootId } = await startFakeHost();
  const panel = idOf({
    ops,
    tag: Tag.PANEL
  });
  assert.equal(rootId(), panel);
  assert.deepEqual(
    ops.find(operation => operation.op === OpKind.SET && operation.name === "style"),
    {
      op: OpKind.SET,
      id: panel,
      name: "style",
      value: {
        display: "flex",
        flexDirection: "column",
        rowGap: 8,
        columnGap: 8
      }
    }
  );
  assert.deepEqual(
    textsOf({
      ops,
      id: idOf({
        ops,
        tag: Tag.LABEL
      })
    }),
    ["Count: 0"]
  );
  const children = ops.findLast(operation => operation.op === OpKind.CHILDREN && operation.id === panel);
  assert.equal(children?.op === OpKind.CHILDREN && children.children.length, 3);
  stop();
});

test("an event from the host runs the handler and the change comes back as one operation", async () => {
  const { host, ops, stop } = await startFakeHost();
  const button = idOf({
    ops,
    tag: Tag.BUTTON
  });
  assert.ok(
    ops.some(operation => operation.op === OpKind.LISTEN && operation.id === button && operation.event === "click")
  );
  const before = ops.length;
  await host.sendMessage(RenderingMessageType.EVENT, {
    id: button,
    name: "click",
    payload: null
  });
  await delay(0);
  assert.deepEqual(ops.slice(before), [
    {
      op: OpKind.SET,
      id: idOf({
        ops,
        tag: Tag.LABEL
      }),
      name: "text",
      value: "Count: 1"
    }
  ]);
  stop();
});

test("a bound input updates state, which mounts what depends on it", async () => {
  const { host, ops, stop } = await startFakeHost();
  const field = idOf({
    ops,
    tag: Tag.TEXT_FIELD
  });
  const before = ops.length;
  await host.sendMessage(RenderingMessageType.EVENT, {
    id: field,
    name: "input",
    payload: {
      value: "Avi"
    }
  });
  await delay(0);
  const added = ops.slice(before);
  assert.ok(
    added.some(operation => operation.op === OpKind.SET && operation.name === "text" && operation.value === "Hello Avi")
  );
  assert.ok(added.some(operation => operation.op === OpKind.CHILDREN && operation.children.length === 4));
  await assert.rejects(
    host.sendMessage(RenderingMessageType.EVENT, {
      id: field,
      name: "input",
      payload: {
        value: 1
      }
    })
  );
  stop();
});

test("a host of another protocol version is refused with an error that names both versions and the fix", async () => {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  host.onMessage(SessionMessageType.HELLO, () => ({ version: PROTOCOL_VERSION + 1 }));
  await assert.rejects(
    runPlugin({
      toolWindows: {},
      transport: pluginEnd,
      onClosed() {}
    }),
    error => {
      assert.ok(error instanceof ProtocolVersionError);
      assert.match(error.message, new RegExp(`version ${PROTOCOL_VERSION + 1}.*version ${PROTOCOL_VERSION}`, "u"));
      assert.match(error.message, /intellij-svelte build/u);
      return true;
    }
  );
});

test("a start that fails undoes what its features attached and ends the session", async () => {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  host.onMessage(SessionMessageType.HELLO, () => ({ version: PROTOCOL_VERSION + 1 }));
  let detached = 0;
  await assert.rejects(
    runPlugin({
      features: [
        () => () => {
          detached += 1;
        }
      ],
      transport: pluginEnd,
      onClosed() {}
    }),
    ProtocolVersionError
  );
  assert.equal(detached, 1);
  assert.equal(globalThis.intellijSvelteIdeSession?.running, null);
});
