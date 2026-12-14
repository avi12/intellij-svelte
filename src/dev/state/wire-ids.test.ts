import assert from "node:assert/strict";
import { test } from "node:test";

import type { Frame } from "#src/messaging/frame.js";
import { RenderingMessageType } from "#src/protocol/areas/ui/rendering.js";
import { NO_ROOT, OpKind } from "#src/protocol/names/ops.js";
import type { Operation } from "#src/protocol/names/ops.js";
import type { TransportListener } from "#src/transport/transport.js";

import { createAdoptingTransport } from "./wire-ids.ts";

function harness() {
  const sent: Frame[] = [];
  const heard: unknown[] = [];
  let listener: TransportListener | null = null;
  const adopting = createAdoptingTransport({
    link: {
      send: frame => sent.push(frame),
      listen(next) {
        listener = next;
        return () => {};
      }
    }
  });
  adopting.transport.listen({
    message: value => heard.push(value),
    malformed() {},
    closed() {}
  });

  function send({ type, data }: { type: string; data: object }) {
    adopting.transport.send({
      id: 0,
      type,
      data: JSON.parse(JSON.stringify(data))
    });
    const frame = sent.at(-1);
    return frame && "data" in frame ? frame.data : undefined;
  }

  return {
    adopt: adopting.adopt,
    send,
    commit: (ops: Operation[]) =>
      send({
        type: RenderingMessageType.COMMIT,
        data: {
          ops
        }
      }),
    receive(id: number) {
      listener?.message({
        id: 1,
        type: RenderingMessageType.EVENT,
        data: {
          id,
          name: "click"
        }
      });
      return heard.at(-1);
    }
  };
}

test("a kept widget loses what its new element no longer has, and answers to the new id", () => {
  const { adopt, commit, send, receive } = harness();
  commit([
    {
      op: OpKind.CREATE,
      id: 1,
      tag: "panel"
    },
    {
      op: OpKind.CREATE,
      id: 2,
      tag: "label"
    },
    {
      op: OpKind.SET,
      id: 1,
      name: "title",
      value: "a"
    },
    {
      op: OpKind.LISTEN,
      id: 1,
      event: "click"
    },
    {
      op: OpKind.CHILDREN,
      id: 1,
      children: [2]
    }
  ]);
  adopt([
    {
      fresh: 3,
      old: 1
    }
  ]);
  const data = commit([
    {
      op: OpKind.DISPOSE,
      id: 2
    },
    {
      op: OpKind.DISPOSE,
      id: 1
    },
    {
      op: OpKind.CREATE,
      id: 3,
      tag: "panel"
    }
  ]);
  assert.deepEqual(data, {
    ops: [
      {
        op: OpKind.DISPOSE,
        id: 2
      },
      {
        op: OpKind.UNSET,
        id: 1,
        name: "title"
      },
      {
        op: OpKind.UNLISTEN,
        id: 1,
        event: "click"
      },
      {
        op: OpKind.CHILDREN,
        id: 1,
        children: []
      }
    ]
  });
  assert.deepEqual(
    send({
      type: RenderingMessageType.FOCUS_ELEMENT,
      data: {
        id: 3
      }
    }),
    { id: 1 }
  );
  assert.deepEqual(receive(1), {
    id: 1,
    type: RenderingMessageType.EVENT,
    data: {
      id: 3,
      name: "click"
    }
  });
  assert.deepEqual(
    send({
      type: RenderingMessageType.COMMIT,
      data: {
        ops: [],
        root: {
          surface: "tool",
          id: NO_ROOT
        }
      }
    }),
    {
      ops: [],
      root: {
        surface: "tool",
        id: NO_ROOT
      }
    }
  );
});

test("a parent emptied and filled again with what it had is not told, so its children keep their selection", () => {
  const { commit } = harness();
  commit([
    {
      op: OpKind.CREATE,
      id: 1,
      tag: "panel"
    },
    {
      op: OpKind.CREATE,
      id: 2,
      tag: "textarea"
    },
    {
      op: OpKind.CHILDREN,
      id: 1,
      children: [2]
    }
  ]);

  const sent = commit([
    {
      op: OpKind.CHILDREN,
      id: 1,
      children: []
    },
    {
      op: OpKind.CHILDREN,
      id: 1,
      children: [2]
    }
  ]);

  assert.deepEqual(sent, { ops: [] });
});
