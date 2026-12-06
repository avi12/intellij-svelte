import assert from "node:assert/strict";
import { test } from "node:test";

import { CommandBatch } from "#src/canvas/context/batch.js";
import { CanvasRenderingContext2D } from "#src/canvas/context/context-2d.js";

import { Path2D } from "./path-2d.ts";
import { PathVerb } from "./path-data.ts";

function blankContext(batches: (number | string)[][] = []) {
  return new CanvasRenderingContext2D(new CommandBatch(commands => batches.push(commands)), {
    size: () => ({
      width: 300,
      height: 150
    }),
    elementId: () => 1,
    copy: () => undefined,
    measure: async () => null,
    pixels: async () => null
  });
}

function segments(path: Path2D) {
  return [...path.data.segments()].map(({ verb, points }) => [
    verb,
    ...points.map(value => Math.round(value * 100) / 100 + 0)
  ]);
}

test("arcTo rounds the corner between two lines, and a straight corner stays a line", () => {
  const corner = new Path2D();
  corner.moveTo(0, 0);
  corner.arcTo(10, 0, 10, 10, 4);
  const [, line, curve] = segments(corner);
  assert.deepEqual(line, [PathVerb.LINE, 6, 0]);
  assert.deepEqual(curve?.slice(-2), [10, 4]);
  const straight = new Path2D("M0 0");
  straight.arcTo(5, 0, 10, 0, 3);
  assert.deepEqual(segments(straight).at(-1), [PathVerb.LINE, 5, 0]);
  assert.throws(() => straight.arcTo(1, 1, 2, 2, -1), { name: "IndexSizeError" });
});

test("SVG path data draws its commands, relative ones and arcs included", () => {
  const path = new Path2D("m1 1 h4 v4 H1 z M0 0 a5 5 0 0 1 10 0");
  const found = segments(path);
  assert.deepEqual(found.slice(0, 5), [[0, 1, 1], [1, 5, 1], [1, 5, 5], [1, 1, 5], [4]]);
  assert.deepEqual(found.at(-1)?.slice(-2), [10, 0]);
  assert.throws(() => new Path2D().roundRect(0, 0, 1, 1, -1), RangeError);
});

test("hit tests follow the transform, the fill rule and the stroke as it is drawn", () => {
  const context = blankContext();
  context.translate(10, 10);
  context.beginPath();
  context.rect(0, 0, 20, 20);
  context.rect(5, 5, 10, 10);
  assert.equal(context.isPointInPath(12, 12), true);
  assert.equal(context.isPointInPath(5, 5), false);
  assert.equal(context.isPointInPath(20, 20), true);
  assert.equal(context.isPointInPath(20, 20, "evenodd"), false);
  const line = new Path2D("M0 0L10 0L10 10");
  context.lineWidth = 4;
  assert.equal(context.isPointInStroke(line, 15, 11), true);
  assert.equal(context.isPointInStroke(line, 15, 13), false);
  assert.equal(context.isPointInStroke(line, 21.9, 8.1), true);
  context.lineJoin = "bevel";
  assert.equal(context.isPointInStroke(line, 21.9, 8.1), false);
  assert.equal(context.isPointInStroke(line, 9, 10), false);
  context.lineCap = "square";
  assert.equal(context.isPointInStroke(line, 9, 10), true);
  context.setLineDash([2, 8]);
  assert.equal(context.isPointInStroke(line, 15, 10), false);
});

test("a Path2D is sent beside the current path, and getTransform answers at once", async () => {
  const batches: (number | string)[][] = [];
  const context = blankContext(batches);
  context.save();
  context.scale(2, 3);
  assert.equal(context.getTransform().d, 3);
  context.restore();
  assert.equal(context.getTransform().isIdentity, true);
  context.stroke(new Path2D("M0 0L1 1"));
  await Promise.resolve();
  assert.equal(batches.length, 1);
});
