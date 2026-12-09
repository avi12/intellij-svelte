import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { CanvasOp } from "#src/canvas/context/opcodes.js";
import Drawing from "#src/components/fixtures/Drawing.svelte";
import { drawing } from "#src/components/fixtures/drawing.svelte.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

const SURFACE = "Drawing";
const FRAMES_MS = 100;

test("a canvas repaints on a change of what it draws and of the drawing code, and its loop ends with it", async () => {
  const ide = await createFakeIde({
    toolWindows: {
      [SURFACE]: Drawing
    }
  });
  await ide.openSurface(SURFACE);
  await delay(0);
  assert.deepEqual(ide.canvasBatches.at(-1), [CanvasOp.RESET, CanvasOp.FILL_RECT, 0, 0, 10, 10]);
  const painted = ide.canvasBatches.length;
  await delay(FRAMES_MS);
  assert.equal(ide.canvasBatches.length, painted, "nothing changed, so nothing is sent");

  drawing.size += 1;
  await delay(0);
  assert.deepEqual(ide.canvasBatches.at(-1), [CanvasOp.RESET, CanvasOp.FILL_RECT, 0, 0, 11, 11]);

  drawing.isEdited = true;
  await delay(0);
  assert.deepEqual(ide.canvasBatches.at(-1), [CanvasOp.RESET, CanvasOp.STROKE_RECT, 0, 0, 11, 11]);

  drawing.isAnimating = true;
  await delay(FRAMES_MS);
  assert.ok(ide.canvasBatches.length > painted + 3);
  await ide.stop();
  await delay(0);
  const stopped = ide.canvasBatches.length;
  await delay(FRAMES_MS);
  assert.equal(ide.canvasBatches.length, stopped);
});
