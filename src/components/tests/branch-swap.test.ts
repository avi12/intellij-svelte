import assert from "node:assert/strict";
import { test } from "node:test";

import BranchSwap from "#src/components/fixtures/BranchSwap.svelte";
import { OpKind } from "#src/protocol/names/ops.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

const SURFACE = "BranchSwap";

test("a button a branch brings in calls its own handler, not the one of the button it replaced", async () => {
  const ide = await createFakeIde({
    toolWindows: {
      [SURFACE]: BranchSwap
    }
  });
  await ide.openSurface(SURFACE);

  /** The live element whose text or tooltip is the given one. */
  function find(text: string) {
    const live = new Set<number>();
    const named = new Map<number, string>();
    for (const operation of ide.ops) {
      if (operation.op === OpKind.CREATE) {
        live.add(operation.id);
      } else if (operation.op === OpKind.DISPOSE) {
        live.delete(operation.id);
      } else if (
        operation.op === OpKind.SET &&
        (operation.name === "text" || operation.name === "tooltip" || operation.name === "label")
      ) {
        named.set(operation.id, String(operation.value));
      }
    }

    return [...live].find(id => named.get(id) === text);
  }

  const play = find("play");
  assert.ok(play !== undefined);
  await ide.fireEvent({
    id: play,
    name: "click"
  });

  const rewind = find("rewind");
  assert.ok(rewind !== undefined);
  await ide.fireEvent({
    id: rewind,
    name: "click"
  });

  assert.ok(find("rewinds 1") !== undefined);
});
