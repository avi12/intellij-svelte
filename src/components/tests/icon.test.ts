import assert from "node:assert/strict";
import { test } from "node:test";

import Icons from "#src/components/fixtures/Icons.svelte";
import { OpKind } from "#src/protocol/names/ops.js";
import { Tag } from "#src/protocol/names/tag.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

const SURFACE = "Icons";

test("an Icon is a label that shows the icon named by name or by src, and a Button takes icon", async () => {
  const ide = await createFakeIde({
    toolWindows: {
      [SURFACE]: Icons
    }
  });
  await ide.openSurface(SURFACE);
  const sets = ide.ops.filter(operation => operation.op === OpKind.SET);
  function iconValues(name: string) {
    return sets.filter(operation => operation.name === name).map(({ value }) => value);
  }
  assert.deepEqual(iconValues("icon"), ["AllIcons.Actions.Copy", "AllIcons.General.Add"]);
  assert.deepEqual(iconValues("iconSrc"), ["/plugin/assets/run.svg"]);
  const created = ide.ops.filter(operation => operation.op === OpKind.CREATE).map(({ tag }) => tag);
  assert.deepEqual(created.slice(0, 3), [Tag.LABEL, Tag.LABEL, Tag.BUTTON]);
  await ide.stop();
});
