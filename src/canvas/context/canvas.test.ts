import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { requestAnimationFrame } from "#src/canvas/link/animation-frame.js";
import { parseColor } from "#src/canvas/paint/color.js";
import { parseFont } from "#src/canvas/paint/font.js";
import { createReleaseScope } from "#src/ide/session.js";

import { CommandBatch } from "./batch.ts";
import { CanvasRenderingContext2D } from "./context-2d.ts";
import { CanvasOp } from "./opcodes.ts";

const FRAMES_MS = 100;

test("the calls of one tick leave as one batch, and a gradient filled in later is sent when used", async () => {
  const batches: (number | string)[][] = [];
  const context = new CanvasRenderingContext2D(new CommandBatch(commands => batches.push(commands)), {
    size: () => ({
      width: 300,
      height: 150
    }),
    elementId: () => 1,
    copy: () => undefined,
    measure: async () => null,
    pixels: async () => null
  });
  const fade = context.createLinearGradient(0, 0, 0, 1);
  context.fillStyle = fade;
  fade.addColorStop(0, "red");
  context.fillRect(0, 0, 2, 3);
  context.lineWidth = -1;
  assert.equal(batches.length, 0);
  await delay(0);
  assert.deepEqual(batches, [
    [CanvasOp.FILL_GRADIENT, 0, 0, 0, 0, 1, 1, 0, 0xff_00_00_ff, CanvasOp.FILL_RECT, 0, 0, 2, 3]
  ]);
});

test("CSS colors and fonts are read as a browser reads them", () => {
  assert.equal(parseColor("#0f0"), 0x00_ff_00_ff);
  assert.equal(parseColor("rgb(255 0 0 / 50%)"), 0xff_00_00_80);
  assert.equal(parseColor("hsl(240, 100%, 50%)"), 0x00_00_ff_ff);
  assert.equal(parseColor("nonsense"), null);
  assert.deepEqual(parseFont("bold 12px 'JetBrains Mono', monospace"), {
    isBold: true,
    isItalic: false,
    size: 12,
    families: "JetBrains Mono,monospace"
  });
});

test("an animation loop ends when the part of the plugin that started it is replaced", async () => {
  const scope = createReleaseScope();
  let frames = 0;
  function frame() {
    frames++;
    requestAnimationFrame(frame);
  }

  scope.run(() => requestAnimationFrame(frame));
  await delay(FRAMES_MS);
  assert.ok(frames > 1);
  scope.release();
  const stopped = frames;
  await delay(FRAMES_MS);
  assert.equal(frames, stopped);
});
