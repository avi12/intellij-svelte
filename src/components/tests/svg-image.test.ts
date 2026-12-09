import assert from "node:assert/strict";
import { test } from "node:test";

import Picture from "#src/components/fixtures/Picture.svelte";
import { OpKind } from "#src/protocol/names/ops.js";
import { Tag } from "#src/protocol/names/tag.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

const SURFACE = "Picture";

test("an SvgImage is one svg-image element that carries the source and its accessible name", async () => {
  const ide = await createFakeIde({
    toolWindows: {
      [SURFACE]: Picture
    }
  });
  await ide.openSurface(SURFACE);
  const created = ide.ops.filter(operation => operation.op === OpKind.CREATE).map(({ tag }) => tag);
  assert.ok(created.includes(Tag.SVG_IMAGE));
  const sets = ide.ops.filter(operation => operation.op === OpKind.SET);
  function values(name: string) {
    return sets.filter(operation => operation.name === name).map(({ value }) => value);
  }
  assert.deepEqual(values("svg"), ['<svg xmlns="http://www.w3.org/2000/svg" width="4" height="2"/>']);
  assert.deepEqual(values("label"), ["Request flow"]);
  await ide.stop();
});
