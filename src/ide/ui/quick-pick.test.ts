import assert from "node:assert/strict";
import { test } from "node:test";

import { connectIde } from "#src/ide/connection.js";
import type { Frame } from "#src/messaging/frame.js";
import { DialogsMessageType } from "#src/protocol/areas/ui/dialogs.js";
import { createIdeLink } from "#src/protocol/link.js";
import { MemoryEnd } from "#src/transport/memory.js";

import { pickValue, pickValues } from "./quick-pick.ts";

/** A host that answers each quick pick with `chosen`, keeping what it was asked. */
function startFakeHost(chosen: number[] | null) {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  const asked: unknown[] = [];
  host.onMessage(DialogsMessageType.SHOW_QUICK_PICK, ({ data }) => {
    asked.push(data);
    return chosen;
  });
  connectIde(
    createIdeLink({
      transport: pluginEnd,
      onClosed() {}
    })
  );
  return asked;
}

const BRANCHES = [
  {
    value: {
      name: "main"
    },
    label: "main",
    description: "origin"
  },
  {
    value: {
      name: "dev"
    },
    label: "dev",
    isPicked: true
  }
];

test("the values of the rows the host chose come back, in the items' order", async () => {
  const asked = startFakeHost([1, 0]);
  const values = await pickValues({
    items: BRANCHES,
    title: "Branches",
    canPickMany: true,
    canMatchDescription: true
  });
  assert.deepEqual(values, [{ name: "dev" }, { name: "main" }]);
  assert.deepEqual(asked, [
    {
      title: "Branches",
      items: [
        {
          label: "main",
          description: "origin",
          isPicked: false
        },
        {
          label: "dev",
          isPicked: true
        }
      ],
      canPickMany: true,
      canMatchDescription: true,
      canMatchDetail: false
    }
  ]);
});

test("a pick closed without a choice is undefined", async () => {
  startFakeHost(null);
  assert.equal(await pickValues({ items: BRANCHES }), undefined);
  assert.equal(await pickValue({ items: BRANCHES }), undefined);
});
