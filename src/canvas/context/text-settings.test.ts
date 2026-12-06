import assert from "node:assert/strict";
import { test } from "node:test";

import { CommandBatch } from "./batch.ts";
import { CanvasRenderingContext2D } from "./context-2d.ts";
import { CanvasOp } from "./opcodes.ts";

test("text settings are sent together, a spacing in em follows the font, and a wrong value is ignored", async () => {
  const batches: (number | string)[][] = [];
  const context = new CanvasRenderingContext2D(new CommandBatch(commands => batches.push(commands)), {
    size: () => ({
      width: 1,
      height: 1
    }),
    elementId: () => 1,
    copy: () => undefined,
    measure: async () => null,
    pixels: async () => null
  });
  context.letterSpacing = "0.5em";
  context.letterSpacing = "wide";
  assert.equal(context.letterSpacing, "0.5em");
  context.font = "20px serif";
  await Promise.resolve();
  assert.deepEqual(batches[0]?.slice(-7), [CanvasOp.TEXT_STYLE, 0, 10, 0, 1, 1, 0]);
});
