// The transform, the current path and the drawing and testing of paths of a 2D context.

import { DrawingState } from "#src/canvas/context/drawing-state.js";
import { CanvasFillRule } from "#src/canvas/context/enums.js";
import { CanvasOp } from "#src/canvas/context/opcodes.js";

import { areFinite } from "./canvas-path.ts";
import { isInFill, isInStroke } from "./hit-test.ts";
import { apply, IDENTITY, invert, type MatrixInit, matrixOf, multiply } from "./matrix.ts";
import { Path2D } from "./path-2d.ts";
import { PathData, PathVerb } from "./path-data.ts";

/** The command each segment is sent as. */
const SEGMENT_COMMANDS = {
  [PathVerb.MOVE]: "MOVE_TO",
  [PathVerb.LINE]: "LINE_TO",
  [PathVerb.QUADRATIC]: "QUADRATIC_TO",
  [PathVerb.BEZIER]: "BEZIER_TO",
  [PathVerb.CLOSE]: "CLOSE_PATH"
} as const;

/** The settings, the transform and the path. */
export class PathDrawing extends DrawingState {
  /** The current path in the canvas's coordinates, which the hit tests read. */
  private readonly path = new PathData();

  override reset() {
    this.path.clear();
    super.reset();
  }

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
    if (areFinite(a, b, c, d, e, f)) {
      this.matrix = multiply({
        outer: this.matrix,
        inner: {
          a,
          b,
          c,
          d,
          e,
          f
        }
      });
      this.batch.push(CanvasOp.TRANSFORM, a, b, c, d, e, f);
    }
  }

  setTransform(...matrix: [MatrixInit?] | [number, number, number, number, number, number]) {
    const [first = {}, b, c, d, e, f] = matrix;
    const next =
      typeof first === "number"
        ? {
            a: first,
            b: Number(b),
            c: Number(c),
            d: Number(d),
            e: Number(e),
            f: Number(f)
          }
        : matrixOf(first);
    const values = [next.a, next.b, next.c, next.d, next.e, next.f];
    if (areFinite(...values)) {
      this.matrix = next;
      this.batch.push(CanvasOp.SET_TRANSFORM, ...values);
    }
  }

  resetTransform() {
    this.setTransform(IDENTITY);
  }

  /** A copy of the current matrix, with the names of the web's `DOMMatrix`. */
  getTransform() {
    const { a, b, c, d, e, f } = this.matrix;
    return {
      a,
      b,
      c,
      d,
      e,
      f,
      m11: a,
      m12: b,
      m21: c,
      m22: d,
      m41: e,
      m42: f,
      is2D: true,
      isIdentity: a === 1 && b === 0 && c === 0 && d === 1 && e === 0 && f === 0
    };
  }

  beginPath() {
    this.path.clear();
    this.batch.push(CanvasOp.BEGIN_PATH);
  }

  fill(first?: Path2D | CanvasFillRule, rule?: CanvasFillRule) {
    this.syncPaint("fillStyle");
    this.ruled({
      command: CanvasOp.FILL,
      first,
      rule
    });
  }

  stroke(path?: Path2D) {
    this.syncPaint("strokeStyle");
    this.withPath(path, () => this.batch.push(CanvasOp.STROKE));
  }

  clip(first?: Path2D | CanvasFillRule, rule?: CanvasFillRule) {
    this.ruled({
      command: CanvasOp.CLIP,
      first,
      rule
    });
  }

  /** The web's `isPointInPath(x, y, rule?)` and `isPointInPath(path, x, y, rule?)`; the point is not transformed. */
  isPointInPath(first: Path2D | number, second: number, third?: number | CanvasFillRule, fourth?: CanvasFillRule) {
    const isOwn = !(first instanceof Path2D);
    const x = isOwn ? first : second;
    const y = isOwn ? second : Number(third);
    const rule = isOwn ? third : fourth;
    return (
      areFinite(x, y) &&
      isInFill({
        path: isOwn ? this.path : first.data.transformed(this.matrix),
        point: {
          x,
          y
        },
        rule: typeof rule === "string" ? rule : "nonzero"
      })
    );
  }

  /** The web's `isPointInStroke(x, y)` and `isPointInStroke(path, x, y)`, with the line as `stroke` draws it. */
  isPointInStroke(first: Path2D | number, second: number, third?: number) {
    const isOwn = !(first instanceof Path2D);
    const x = isOwn ? first : second;
    const y = isOwn ? second : Number(third);
    // The line is as wide as the transform makes it, so the test is made before the transform
    const inverse = invert(this.matrix);
    return (
      inverse !== null &&
      areFinite(x, y) &&
      isInStroke({
        path: isOwn ? this.path.transformed(inverse) : first.data,
        point: apply({
          matrix: inverse,
          x,
          y
        }),
        style: this.strokeSettings
      })
    );
  }

  protected segment(verb: PathVerb, points: readonly number[]) {
    this.path.add({
      verb,
      points,
      matrix: this.matrix
    });
    this.batch.push(CanvasOp[SEGMENT_COMMANDS[verb]], ...points);
  }

  protected currentPoint() {
    const inverse = invert(this.matrix);
    if (this.path.isEmpty || !inverse) {
      return null;
    }

    return apply({
      matrix: inverse,
      ...this.path.last
    });
  }

  private ruled({
    command,
    first,
    rule
  }: {
    command: number;
    first?: Path2D | CanvasFillRule | undefined;
    rule?: CanvasFillRule | undefined;
  }) {
    const chosen = typeof first === "string" ? first : (rule ?? "nonzero");
    this.withPath(first, () => this.batch.push(command, CanvasFillRule.indexOf(chosen)));
  }

  /** Runs a command on a `Path2D` rather than the current path, which stays as it is. */
  private withPath(path: unknown, draw: () => void) {
    if (!(path instanceof Path2D)) {
      draw();
      return;
    }

    this.batch.push(CanvasOp.SCRATCH_PATH);
    for (const { verb, points } of path.data.segments()) {
      this.batch.push(CanvasOp[SEGMENT_COMMANDS[verb]], ...points);
    }
    draw();
    this.batch.push(CanvasOp.CURRENT_PATH);
  }
}
