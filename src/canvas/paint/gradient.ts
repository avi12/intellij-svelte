import { parseColor } from "./color.ts";

/** The kinds of gradient, by the number the host reads. */
export const GradientKind = {
  LINEAR: 0,
  RADIAL: 1,
  CONIC: 2
} as const;

/**
 * The web's `CanvasGradient`. Java2D draws a radial gradient around one circle, so the first circle of
 * `createRadialGradient` gives the focus and the share of the radius where the stops start.
 *
 * @example
 *   const fade = context.createLinearGradient(0, 0, 0, 100);
 *   fade.addColorStop(0, "#00e5ff");
 *   fade.addColorStop(1, "transparent");
 */
export class CanvasGradient {
  /** Grows with each stop, so a context knows to send the gradient again. */
  version = 0;
  private readonly stops: (readonly [number, number])[] = [];

  private readonly shape: {
    kind: (typeof GradientKind)[keyof typeof GradientKind];
    points: readonly number[];
  };

  constructor(shape: { kind: (typeof GradientKind)[keyof typeof GradientKind]; points: readonly number[] }) {
    this.shape = shape;
  }

  /** Adds a color at a place from 0 to 1 along the gradient. */
  addColorStop(offset: number, color: string) {
    const isPlaced = offset >= 0 && offset <= 1;
    if (!isPlaced) {
      throw new DOMException(`addColorStop: the offset is from 0 to 1, not ${offset}`, "IndexSizeError");
    }

    const parsed = parseColor(color);
    if (parsed === null) {
      throw new DOMException(`addColorStop: '${color}' is not a color`, "SyntaxError");
    }

    this.stops.push([offset, parsed]);
    this.version++;
  }

  /** The arguments of the host's gradient command. */
  encode() {
    const stops = this.stops.toSorted(([left], [right]) => left - right);
    return [this.shape.kind, ...this.shape.points, stops.length, ...stops.flat()];
  }
}
