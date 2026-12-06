// The transform and the path commands of a 2D context.

import { DrawingState } from "#src/canvas/context/drawing-state.js";
import { CanvasOp } from "#src/canvas/context/opcodes.js";

const FULL_TURN = Math.PI * 2;

/** A matrix as `setTransform` takes it. */
export interface Matrix {
  readonly a: number;
  readonly b: number;
  readonly c: number;
  readonly d: number;
  readonly e: number;
  readonly f: number;
}

/** The sweep of an arc from `start` to `end`, as the web winds it: never more than one turn. */
function sweepOf({ start, end, isCounterclockwise }: { start: number; end: number; isCounterclockwise: boolean }) {
  const turned = isCounterclockwise ? start - end : end - start;
  const isWholeTurn = turned >= FULL_TURN;
  const sweep = isWholeTurn ? FULL_TURN : ((turned % FULL_TURN) + FULL_TURN) % FULL_TURN;
  return isCounterclockwise ? -sweep : sweep;
}

/** The settings, the transform and the path. */
export class PathDrawing extends DrawingState {
  translate(x: number, y: number) {
    this.transform(1, 0, 0, 1, x, y);
  }

  scale(x: number, y: number) {
    this.transform(x, 0, 0, y, 0, 0);
  }

  rotate(angle: number) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    this.transform(cos, sin, -sin, cos, 0, 0);
  }

  // The web's signature
  transform(a: number, b: number, c: number, d: number, e: number, f: number) {
    this.batch.push(CanvasOp.TRANSFORM, a, b, c, d, e, f);
  }

  setTransform(...matrix: [Matrix] | [number, number, number, number, number, number]) {
    const [first] = matrix;
    const values = typeof first === "number" ? matrix : [first.a, first.b, first.c, first.d, first.e, first.f];
    this.batch.push(CanvasOp.SET_TRANSFORM, ...values.map(Number));
  }

  resetTransform() {
    this.setTransform(1, 0, 0, 1, 0, 0);
  }

  beginPath() {
    this.batch.push(CanvasOp.BEGIN_PATH);
  }

  closePath() {
    this.batch.push(CanvasOp.CLOSE_PATH);
  }

  moveTo(x: number, y: number) {
    this.batch.push(CanvasOp.MOVE_TO, x, y);
  }

  lineTo(x: number, y: number) {
    this.batch.push(CanvasOp.LINE_TO, x, y);
  }

  quadraticCurveTo(controlX: number, controlY: number, x: number, y: number) {
    this.batch.push(CanvasOp.QUADRATIC_TO, controlX, controlY, x, y);
  }

  bezierCurveTo(firstX: number, firstY: number, secondX: number, secondY: number, x: number, y: number) {
    this.batch.push(CanvasOp.BEZIER_TO, firstX, firstY, secondX, secondY, x, y);
  }

  rect(x: number, y: number, width: number, height: number) {
    this.batch.push(CanvasOp.RECT, x, y, width, height);
  }

  /** One radius for the four corners. */
  roundRect(x: number, y: number, width: number, height: number, radius = 0) {
    this.batch.push(CanvasOp.ROUND_RECT, x, y, width, height, radius);
  }

  arc(x: number, y: number, radius: number, start: number, end: number, isCounterclockwise = false) {
    this.ellipse(x, y, radius, radius, 0, start, end, isCounterclockwise);
  }

  ellipse(
    x: number,
    y: number,
    radiusX: number,
    radiusY: number,
    rotation: number,
    start: number,
    end: number,
    isCounterclockwise = false
  ) {
    const isValid = radiusX < 0 || radiusY < 0;
    if (isValid) {
      throw new DOMException("A radius cannot be negative", "IndexSizeError");
    }

    const sweep = sweepOf({
      start,
      end,
      isCounterclockwise
    });
    this.batch.push(CanvasOp.ELLIPSE, x, y, radiusX, radiusY, rotation, start, sweep);
  }
}
