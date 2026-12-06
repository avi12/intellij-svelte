import assert from "node:assert/strict";
import { test } from "node:test";

import { CommandBatch } from "#src/canvas/context/batch.js";
import { CanvasRenderingContext2D } from "#src/canvas/context/context-2d.js";
import { CanvasOp } from "#src/canvas/context/opcodes.js";

function contextOf({ element, log }: { element: number; log: unknown[] }) {
  return new CanvasRenderingContext2D(new CommandBatch(commands => log.push([element, ...commands])), {
    size: () => ({
      width: 20,
      height: 10
    }),
    elementId: () => element,
    copy: request => log.push(request),
    measure: async () => null,
    pixels: async () => null
  });
}

test("drawing a canvas on another sends its waiting commands, then the copy, then the draw", () => {
  const log: unknown[] = [];
  const source = contextOf({
    element: 4,
    log
  });
  const target = contextOf({
    element: 9,
    log
  });
  source.fillRect(0, 0, 1, 1);
  target.drawImage(source.canvas, 5, 6);
  assert.deepEqual(log, [
    [4, CanvasOp.FILL_RECT, 0, 0, 1, 1],
    {
      source: 4,
      image: -5
    },
    [9, CanvasOp.DRAW_IMAGE, -5, 0, 0, 20, 10, 5, 6, 20, 10]
  ]);
});

test("a pattern is sent with its matrix, and a part of ImageData as that part alone", async () => {
  const log: unknown[] = [];
  const context = contextOf({
    element: 1,
    log
  });
  const pattern = context.createPattern(context.canvas, "repeat-x");
  pattern.setTransform({ a: 2 });
  context.fillStyle = pattern;
  context.fillRect(0, 0, 1, 1);
  assert.throws(() => context.createPattern(context.canvas, "tile"), { name: "SyntaxError" });
  const image = context.createImageData(2, 2);
  image.data.fill(7, 12);
  context.putImageData(image, 3, 3, 1, 1, 5, 5);
  await Promise.resolve();
  const sent = log.flat();
  const fill = sent.indexOf(CanvasOp.FILL_PATTERN);
  assert.deepEqual(sent.slice(fill + 2, fill + 8), [1, 2, 0, 0, 1, 0]);
  assert.deepEqual(sent.slice(-5), [4, 4, 1, 1, Buffer.alloc(4, 7).toString("base64")]);
});
