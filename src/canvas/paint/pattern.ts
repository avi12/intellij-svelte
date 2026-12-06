import { CanvasPatternRepetition } from "#src/canvas/context/enums.js";
import { IDENTITY, type MatrixInit, matrixOf } from "#src/canvas/geometry/matrix.js";

/**
 * The web's `CanvasPattern`, from `createPattern`: a picture repeated as a paint.
 *
 * @example
 *   const tiles = context.createPattern(image, "repeat");
 *   tiles?.setTransform({ a: 2, d: 2 });
 */
export class CanvasPattern {
  private matrix = IDENTITY;

  private readonly image: number;
  private readonly repetition: CanvasPatternRepetition;

  constructor({ image, repetition }: { image: number; repetition: CanvasPatternRepetition }) {
    this.image = image;
    this.repetition = repetition;
  }

  /** Places the pattern; a matrix with a value that is not finite is ignored. */
  setTransform(transform: MatrixInit = {}) {
    const next = matrixOf(transform);
    const isFinite = Object.values(next).every(value => Number.isFinite(value));
    if (isFinite) {
      this.matrix = next;
    }
  }

  /** The arguments of the host's pattern command. */
  encode() {
    const { a, b, c, d, e, f } = this.matrix;
    return [this.image, CanvasPatternRepetition.indexOf(this.repetition), a, b, c, d, e, f];
  }
}
