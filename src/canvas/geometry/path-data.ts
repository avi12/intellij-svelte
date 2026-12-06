// A path as lines and curves in one flat list, which is reused from frame to frame.

import { apply, type Matrix } from "./matrix.ts";

/** The segments a path is made of; each takes `POINT_COUNTS` points. */
export const PathVerb = {
  MOVE: 0,
  LINE: 1,
  QUADRATIC: 2,
  BEZIER: 3,
  CLOSE: 4
} as const;

/** A segment's kind. */
export type PathVerb = (typeof PathVerb)[keyof typeof PathVerb];

export const POINT_COUNTS: Readonly<Record<PathVerb, number>> = {
  [PathVerb.MOVE]: 1,
  [PathVerb.LINE]: 1,
  [PathVerb.QUADRATIC]: 2,
  [PathVerb.BEZIER]: 3,
  [PathVerb.CLOSE]: 0
};

const VERBS: readonly PathVerb[] = Object.values(PathVerb);

/** Verbs, each followed by the x and y of its points. */
export class PathData {
  private readonly values: number[] = [];
  private startX = 0;
  private startY = 0;
  private lastX = 0;
  private lastY = 0;

  get isEmpty() {
    return this.values.length === 0;
  }

  /** The end of the last segment. */
  get last() {
    return {
      x: this.lastX,
      y: this.lastY
    };
  }

  clear() {
    this.values.length = 0;
  }

  /** Adds a segment whose points go through `matrix`. */
  add({ verb, points, matrix }: { verb: PathVerb; points: readonly number[]; matrix?: Matrix }) {
    this.values.push(verb);
    for (let index = 0; index < POINT_COUNTS[verb] * 2; index += 2) {
      const x = points[index] ?? 0;
      const y = points[index + 1] ?? 0;
      const point = matrix
        ? apply({
            matrix,
            x,
            y
          })
        : {
            x,
            y
          };
      this.lastX = point.x;
      this.lastY = point.y;
      this.values.push(point.x, point.y);
    }

    if (verb === PathVerb.MOVE) {
      this.startX = this.lastX;
      this.startY = this.lastY;
    } else if (verb === PathVerb.CLOSE) {
      this.lastX = this.startX;
      this.lastY = this.startY;
    }
  }

  /**
   * Each segment in order.
   *
   * @yields The verb and its points.
   */
  *segments() {
    let start = 0;
    const { length } = this.values;
    while (start < length) {
      const verb = VERBS[this.values[start] ?? 0] ?? PathVerb.CLOSE;
      const end = start + 1 + POINT_COUNTS[verb] * 2;
      yield {
        verb,
        points: this.values.slice(start + 1, end)
      };
      start = end;
    }
  }

  /** A copy with every point put through `matrix`. */
  transformed(matrix: Matrix) {
    const result = new PathData();
    for (const { verb, points } of this.segments()) {
      result.add({
        verb,
        points,
        matrix
      });
    }

    return result;
  }
}
