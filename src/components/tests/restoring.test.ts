import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { restored } from "#src/components/fixtures/restored.js";
import Restoring from "#src/components/fixtures/Restoring.svelte";
import { OpKind } from "#src/protocol/names/ops.js";
import { Tag } from "#src/protocol/names/tag.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

const SURFACE = "Restoring";

test("an effect that puts back a scroll position or a selection does not run again as the user moves on", async () => {
  const ide = await createFakeIde({
    toolWindows: {
      [SURFACE]: Restoring
    }
  });
  await ide.openSurface(SURFACE);
  await delay(0);
  const atFirst = [...restored];
  assert.deepEqual(new Set(atFirst), new Set(["pane", "area"]));

  function idOf(tag: string) {
    const created = ide.ops.find(operation => operation.op === OpKind.CREATE && operation.tag === tag);
    assert.ok(created);
    return created.id;
  }

  await ide.fireEvent({
    id: idOf(Tag.SCROLL_PANE),
    name: "scroll",
    payload: {
      scrollTop: 90
    }
  });
  await ide.fireEvent({
    id: idOf(Tag.TEXT_AREA),
    name: "selectionchange",
    payload: {
      selectionStart: 3,
      selectionEnd: 3
    }
  });
  await delay(0);
  assert.deepEqual(restored, atFirst);
  await ide.stop();
});
