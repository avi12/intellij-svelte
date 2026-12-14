import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate as nextTick } from "node:timers/promises";

import { createAdoptingTransport } from "#src/dev/state/wire-ids.js";
import { requestFrameSchema } from "#src/messaging/frame.js";
import type { Frame } from "#src/messaging/frame.js";
import { jsonSchema } from "#src/messaging/json.js";
import { EmbedsMessageType } from "#src/protocol/areas/editor/embeds.js";
import { RenderingMessageType } from "#src/protocol/areas/ui/rendering.js";
import { commitSchema, OpKind } from "#src/protocol/names/ops.js";
import type { Commit, Operation } from "#src/protocol/names/ops.js";
import type { TransportListener } from "#src/transport/transport.js";

import { createMirror, restoreMirror, serializeMirror } from "./mirror.ts";

const EMBED_ID = 7;
const PLACEMENT = {
  path: "/project/main.ts",
  afterLine: 4
};

/** A host that records what it is sent, and a link to it that runs of the plugin listen to in turn. */
function fakeHost(mirror = createMirror()) {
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
    },
    mirror
  });

  function startRun() {
    heard.length = 0;
    adopting.transport.listen({
      message: value => heard.push(value),
      malformed() {},
      closed() {}
    });
  }

  function send({ type, data, id = 0 }: { type: string; data: object; id?: number }) {
    adopting.transport.send({
      id,
      type,
      data: jsonSchema.parse(data)
    });
  }

  function taken() {
    return sent.splice(0).map(frame => requestFrameSchema.parse(frame));
  }

  return {
    ...adopting,
    mirror,
    heard,
    startRun,
    send,
    taken,
    answer: (frame: object) => listener?.message(jsonSchema.parse(frame)),
    commit: (commit: Commit) =>
      send({
        type: RenderingMessageType.COMMIT,
        data: commit
      }),
    commits: () =>
      taken()
        .filter(frame => frame.type === RenderingMessageType.COMMIT)
        .map(frame => commitSchema.parse(frame.data))
  };
}

/** A panel with a text field in it, numbered from `first`, as a run draws it. */
function drawing({ surface, first, hint = "Search" }: { surface: string; first: number; hint?: string }) {
  const field = first + 1;
  const ops: Operation[] = [
    {
      op: OpKind.CREATE,
      id: first,
      tag: "panel"
    },
    {
      op: OpKind.CREATE,
      id: field,
      tag: "textfield"
    },
    {
      op: OpKind.SET,
      id: field,
      name: "placeholder",
      value: hint
    },
    {
      op: OpKind.CHILDREN,
      id: first,
      children: [field]
    }
  ];
  return {
    ops,
    root: {
      surface,
      id: first
    }
  };
}

const TEARDOWN: Commit = {
  ops: [
    {
      op: OpKind.DISPOSE,
      id: 1
    },
    {
      op: OpKind.DISPOSE,
      id: 0
    }
  ]
};

test("a restart keeps the same widgets, and sends no teardown", () => {
  const host = fakeHost();
  host.startRun();
  host.commit(
    drawing({
      surface: "Todo",
      first: 0
    })
  );
  host.taken();

  host.handOver();
  host.commit(TEARDOWN);
  assert.deepEqual(host.taken(), []);

  host.startRun();
  host.commit(
    drawing({
      surface: "Todo",
      first: 0,
      hint: "Find"
    })
  );

  assert.deepEqual(host.commits(), [
    {
      ops: [
        {
          op: OpKind.SET,
          id: 1,
          name: "placeholder",
          value: "Find"
        }
      ],
      root: {
        surface: "Todo",
        id: 0
      }
    }
  ]);
});

test("a run that never draws leaves what is on screen, and the one after it takes it over", () => {
  const host = fakeHost();
  host.startRun();
  host.commit(
    drawing({
      surface: "Todo",
      first: 0
    })
  );
  host.handOver();
  host.taken();

  host.startRun();
  host.commit({
    ops: [
      {
        op: OpKind.CREATE,
        id: 0,
        tag: "label"
      }
    ]
  });
  assert.deepEqual(host.taken(), []);

  host.startRun();
  host.commit(
    drawing({
      surface: "Todo",
      first: 0
    })
  );
  assert.deepEqual(host.commits()[0]?.ops, []);
});

test("an embed mounted again is the one the host already shows", async () => {
  const host = fakeHost();
  host.startRun();
  host.send({
    id: 1,
    type: EmbedsMessageType.EMBED_SURFACE,
    data: {
      ...PLACEMENT,
      surface: "embed:0"
    }
  });
  host.answer({
    id: 1,
    response: {
      embedId: EMBED_ID
    }
  });
  host.commit(
    drawing({
      surface: "embed:0",
      first: 0
    })
  );
  host.handOver();
  host.send({
    type: EmbedsMessageType.DISPOSE_EMBED,
    data: {
      embedId: EMBED_ID
    }
  });
  host.commit(TEARDOWN);
  host.taken();

  host.startRun();
  host.send({
    id: 1,
    type: EmbedsMessageType.EMBED_SURFACE,
    data: {
      ...PLACEMENT,
      surface: "embed:0"
    }
  });
  await nextTick();

  assert.deepEqual(host.taken(), []);
  assert.deepEqual(host.heard[0], {
    id: 1,
    response: {
      embedId: EMBED_ID
    }
  });
  assert.equal(requestFrameSchema.parse(host.heard[1]).type, RenderingMessageType.SURFACE_OPENED);
  host.commit(
    drawing({
      surface: "embed:0",
      first: 0
    })
  );
  assert.deepEqual(host.commits()[0]?.ops, []);
});

test("another process takes over the widgets the one before it drew", () => {
  const before = fakeHost();
  before.startRun();
  before.commit(
    drawing({
      surface: "Todo",
      first: 0
    })
  );
  const mirror = createMirror();
  restoreMirror({
    mirror,
    text: serializeMirror(before.mirror)
  });

  const host = fakeHost(mirror);
  host.startRun();
  host.commit(
    drawing({
      surface: "Todo",
      first: 0
    })
  );
  assert.deepEqual(host.commits()[0], {
    ops: [],
    root: {
      surface: "Todo",
      id: 0
    }
  });
});
