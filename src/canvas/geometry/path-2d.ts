// The web's `Path2D`.

import { CanvasPath } from "./canvas-path.ts";
import { type MatrixInit, matrixOf } from "./matrix.ts";
import { PathData, type PathVerb } from "./path-data.ts";
import { drawSvgPath } from "./svg-path.ts";

/**
 * The web's `Path2D`: a path built once and filled, stroked, clipped or hit tested many times.
 *
 * @example
 *   const star = new Path2D("M12 2L15 22L2 9H22L9 22Z");
 *   context.fill(star);
 */
export class Path2D extends CanvasPath {
  /** The segments, in the path's own coordinates. */
  readonly data = new PathData();

  constructor(source?: Path2D | string) {
    super();

    if (typeof source === "string") {
      drawSvgPath({
        path: this,
        data: source
      });
    } else if (source) {
      this.addPath(source);
    }
  }

  addPath(path: Path2D, transform: MatrixInit = {}) {
    // A copy first, so a path can be added to itself
    for (const { verb, points } of path.data.transformed(matrixOf(transform)).segments()) {
      this.segment(verb, points);
    }
  }

  protected segment(verb: PathVerb, points: readonly number[]) {
    this.data.add({
      verb,
      points
    });
  }

  protected currentPoint() {
    return this.data.isEmpty ? null : this.data.last;
  }
}
