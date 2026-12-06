// The web's `CanvasPath`: what a context and a `Path2D` share. Every shape becomes lines and curves here.

import { PathVerb } from "./path-data.ts";

const FULL_TURN = Math.PI * 2;
const QUARTER_TURN = Math.PI / 2;
const KAPPA = (4 / 3) * Math.tan(Math.PI / 8);
const ARC_FACTOR = 4 / 3;
const CORNERS = 4;
/** What an angle computed from points may be off by. */
const ROUNDING = 1e-9;

/** A corner radius of `roundRect`. */
export interface CornerRadius {
  readonly x?: number;
  readonly y?: number;
}

/** Whether every number is finite; the web ignores a path call with one that is not. */
export function areFinite(...values: readonly number[]) {
  return values.every(value => Number.isFinite(value));
}

/** The sweep of an arc from `start` to `end`, as the web winds it: never more than one turn. */
function sweepOf({ start, end, isCounterclockwise }: { start: number; end: number; isCounterclockwise: boolean }) {
  const turned = isCounterclockwise ? start - end : end - start;
  const isWholeTurn = turned >= FULL_TURN;
  const sweep = isWholeTurn ? FULL_TURN : ((turned % FULL_TURN) + FULL_TURN) % FULL_TURN;
  return isCounterclockwise ? -sweep : sweep;
}

function cornerOf(radius: number | CornerRadius) {
  const x = typeof radius === "number" ? radius : (radius.x ?? 0);
  const y = typeof radius === "number" ? radius : (radius.y ?? 0);
  const isNegative = x < 0 || y < 0;
  if (isNegative) {
    throw new RangeError("roundRect: a radius cannot be negative");
  }

  return {
    x,
    y
  };
}

/** The four radii of `roundRect`, top left first and clockwise. */
function cornersOf(radii: number | CornerRadius | readonly (number | CornerRadius)[]) {
  const list: readonly (number | CornerRadius)[] = typeof radii === "object" && "length" in radii ? radii : [radii];
  const isCounted = list.length >= 1 && list.length <= CORNERS;
  if (!isCounted) {
    throw new RangeError(`roundRect takes one to four radii, not ${list.length}`);
  }

  const [first = 0, second = first, third = first, fourth = second] = list;
  return {
    topLeft: cornerOf(first),
    topRight: cornerOf(second),
    bottomRight: cornerOf(third),
    bottomLeft: cornerOf(fourth)
  };
}

/** The path methods of the web, over the one thing a subclass does with a segment. */
export abstract class CanvasPath {
  /** Takes a segment in the coordinates of the call. */
  protected abstract segment(verb: PathVerb, points: readonly number[]): void;

  /** The end of the path in the coordinates of the call; `null` for a path with no subpath. */
  protected abstract currentPoint(): {
    x: number;
    y: number;
  } | null;

  closePath() {
    if (this.currentPoint()) {
      this.segment(PathVerb.CLOSE, []);
    }
  }

  moveTo(x: number, y: number) {
    if (areFinite(x, y)) {
      this.segment(PathVerb.MOVE, [x, y]);
    }
  }

  lineTo(x: number, y: number) {
    if (areFinite(x, y)) {
      this.segment(this.currentPoint() ? PathVerb.LINE : PathVerb.MOVE, [x, y]);
    }
  }

  quadraticCurveTo(controlX: number, controlY: number, x: number, y: number) {
    if (areFinite(controlX, controlY, x, y)) {
      this.ensureSubpath(controlX, controlY);
      this.segment(PathVerb.QUADRATIC, [controlX, controlY, x, y]);
    }
  }

  bezierCurveTo(firstX: number, firstY: number, secondX: number, secondY: number, x: number, y: number) {
    if (areFinite(firstX, firstY, secondX, secondY, x, y)) {
      this.ensureSubpath(firstX, firstY);
      this.segment(PathVerb.BEZIER, [firstX, firstY, secondX, secondY, x, y]);
    }
  }

  rect(x: number, y: number, width: number, height: number) {
    if (!areFinite(x, y, width, height)) {
      return;
    }

    this.segment(PathVerb.MOVE, [x, y]);
    this.segment(PathVerb.LINE, [x + width, y]);
    this.segment(PathVerb.LINE, [x + width, y + height]);
    this.segment(PathVerb.LINE, [x, y + height]);
    this.segment(PathVerb.CLOSE, []);
    this.segment(PathVerb.MOVE, [x, y]);
  }

  /** The web's `radii`: one radius, or up to four from the top left, each a number or `{ x, y }`. */
  roundRect(
    x: number,
    y: number,
    width: number,
    height: number,
    radii: number | CornerRadius | readonly (number | CornerRadius)[] = 0
  ) {
    if (!areFinite(x, y, width, height)) {
      return;
    }

    const { topLeft, topRight, bottomRight, bottomLeft } = cornersOf(radii);
    // Radii that overlap shrink together
    const shares = [
      Math.abs(width) / (topLeft.x + topRight.x),
      Math.abs(width) / (bottomLeft.x + bottomRight.x),
      Math.abs(height) / (topLeft.y + bottomLeft.y),
      Math.abs(height) / (topRight.y + bottomRight.y)
    ];
    const share = Math.min(1, ...shares.filter(value => !Number.isNaN(value)));
    // A negative size mirrors the corners with it
    const signX = Math.sign(width) || 1;
    const signY = Math.sign(height) || 1;
    function sized(corner: { x: number; y: number }) {
      return {
        x: corner.x * share * signX,
        y: corner.y * share * signY
      };
    }

    const first = sized(topLeft);
    const second = sized(topRight);
    const third = sized(bottomRight);
    const fourth = sized(bottomLeft);
    const right = x + width;
    const bottom = y + height;
    const rest = 1 - KAPPA;
    this.segment(PathVerb.MOVE, [x + first.x, y]);
    this.segment(PathVerb.LINE, [right - second.x, y]);
    this.segment(PathVerb.BEZIER, [right - second.x * rest, y, right, y + second.y * rest, right, y + second.y]);
    this.segment(PathVerb.LINE, [right, bottom - third.y]);
    const beforeCorner = [right, bottom - third.y * rest, right - third.x * rest, bottom];
    this.segment(PathVerb.BEZIER, [...beforeCorner, right - third.x, bottom]);
    this.segment(PathVerb.LINE, [x + fourth.x, bottom]);
    this.segment(PathVerb.BEZIER, [x + fourth.x * rest, bottom, x, bottom - fourth.y * rest, x, bottom - fourth.y]);
    this.segment(PathVerb.LINE, [x, y + first.y]);
    this.segment(PathVerb.BEZIER, [x, y + first.y * rest, x + first.x * rest, y, x + first.x, y]);
    this.segment(PathVerb.CLOSE, []);
    this.segment(PathVerb.MOVE, [x, y]);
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
    if (!areFinite(x, y, radiusX, radiusY, rotation, start, end)) {
      return;
    }

    const isNegative = radiusX < 0 || radiusY < 0;
    if (isNegative) {
      throw new DOMException("A radius cannot be negative", "IndexSizeError");
    }

    const sweep = sweepOf({
      start,
      end,
      isCounterclockwise
    });
    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);
    // The place of a point of the circle of radius one, on the ellipse
    function place(unitX: number, unitY: number) {
      const along = unitX * radiusX;
      const across = unitY * radiusY;
      return [x + along * cos - across * sin, y + along * sin + across * cos] as const;
    }

    this.lineTo(...place(Math.cos(start), Math.sin(start)));
    const count = Math.ceil(Math.abs(sweep) / QUARTER_TURN - ROUNDING);
    const step = count === 0 ? 0 : sweep / count;
    const handle = ARC_FACTOR * Math.tan(step / CORNERS);
    for (let index = 0; index < count; index++) {
      const from = start + step * index;
      const to = from + step;
      this.segment(PathVerb.BEZIER, [
        ...place(Math.cos(from) - handle * Math.sin(from), Math.sin(from) + handle * Math.cos(from)),
        ...place(Math.cos(to) + handle * Math.sin(to), Math.sin(to) - handle * Math.cos(to)),
        ...place(Math.cos(to), Math.sin(to))
      ]);
    }
  }

  arcTo(x1: number, y1: number, x2: number, y2: number, radius: number) {
    if (!areFinite(x1, y1, x2, y2, radius)) {
      return;
    }

    this.ensureSubpath(x1, y1);

    if (radius < 0) {
      throw new DOMException("arcTo: a radius cannot be negative", "IndexSizeError");
    }

    const from = this.currentPoint() ?? {
      x: x1,
      y: y1
    };
    const back = Math.hypot(from.x - x1, from.y - y1);
    const ahead = Math.hypot(x2 - x1, y2 - y1);
    const turn = (x1 - from.x) * (y2 - y1) - (y1 - from.y) * (x2 - x1);
    const isStraight = back === 0 || ahead === 0 || radius === 0 || Math.abs(turn) <= Number.EPSILON * back * ahead;
    if (isStraight) {
      this.lineTo(x1, y1);
      return;
    }

    const backX = (from.x - x1) / back;
    const backY = (from.y - y1) / back;
    const aheadX = (x2 - x1) / ahead;
    const aheadY = (y2 - y1) / ahead;
    const half = Math.acos(Math.min(1, Math.max(-1, backX * aheadX + backY * aheadY))) / 2;
    const tangent = radius / Math.tan(half);
    const reach = radius / Math.sin(half) / Math.hypot(backX + aheadX, backY + aheadY);
    const centerX = x1 + (backX + aheadX) * reach;
    const centerY = y1 + (backY + aheadY) * reach;
    this.arc(
      centerX,
      centerY,
      radius,
      Math.atan2(y1 + backY * tangent - centerY, x1 + backX * tangent - centerX),
      Math.atan2(y1 + aheadY * tangent - centerY, x1 + aheadX * tangent - centerX),
      turn < 0
    );
  }

  private ensureSubpath(x: number, y: number) {
    if (!this.currentPoint()) {
      this.segment(PathVerb.MOVE, [x, y]);
    }
  }
}
