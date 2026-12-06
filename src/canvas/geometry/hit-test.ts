// Whether a point lies in a path, answered here so `isPointInPath` stays synchronous, as on the web.

import type { CanvasFillRule } from "#src/canvas/context/enums.js";

import { type PathData, PathVerb } from "./path-data.ts";
import { dashed, direction, flatten, type Point, type Polyline, type StrokeStyle } from "./polyline.ts";

/** How far, in pixels, a point may be from an edge and still be on it. */
const ON_EDGE = 1e-6;

function distanceToSegment({ point, from, to }: Record<"point" | "from" | "to", Point>) {
  const x = to.x - from.x;
  const y = to.y - from.y;
  const length = x * x + y * y;
  const share = length === 0 ? 0 : Math.max(0, Math.min(1, ((point.x - from.x) * x + (point.y - from.y) * y) / length));
  return Math.hypot(point.x - from.x - x * share, point.y - from.y - y * share);
}

/** The winding number of `point` in a closed polygon, or `null` on its edge. */
function windingOf({ point, polygon }: { point: Point; polygon: readonly Point[] }) {
  let winding = 0;
  for (const [index, from] of polygon.entries()) {
    const to = polygon[(index + 1) % polygon.length] ?? from;
    const isOnEdge =
      distanceToSegment({
        point,
        from,
        to
      }) <= ON_EDGE;
    if (isOnEdge) {
      return null;
    }

    const side = (to.x - from.x) * (point.y - from.y) - (point.x - from.x) * (to.y - from.y);
    const isUpward = from.y <= point.y && to.y > point.y && side > 0;
    const isDownward = from.y > point.y && to.y <= point.y && side < 0;
    winding += Number(isUpward) - Number(isDownward);
  }

  return winding;
}

/** The web's `isPointInPath` over a path in the same coordinates as the point; the edge counts. */
export function isInFill({ path, point, rule }: { path: PathData; point: Point; rule: CanvasFillRule }) {
  let winding = 0;
  for (const { points } of flatten(path)) {
    if (points.length < 2) {
      continue;
    }

    const own = windingOf({
      point,
      polygon: points
    });
    if (own === null) {
      return true;
    }

    winding += own;
  }

  return rule === "evenodd" ? Math.abs(winding) % 2 === 1 : winding !== 0;
}

function isInPolygon({ point, polygon }: { point: Point; polygon: readonly Point[] }) {
  return (
    windingOf({
      point,
      polygon
    }) !== 0
  );
}

/** Whether the point is in what a join adds outside the corner at `at`. */
function isInJoin({
  point,
  before,
  at,
  after,
  style
}: Record<"point" | "before" | "at" | "after", Point> & { style: StrokeStyle }) {
  const half = style.lineWidth / 2;
  if (style.lineJoin === "round") {
    return Math.hypot(point.x - at.x, point.y - at.y) <= half;
  }

  const into = direction({
    from: before,
    to: at
  });
  const out = direction({
    from: at,
    to: after
  });
  const turn = into.x * out.y - into.y * out.x;
  if (turn === 0) {
    return false;
  }

  const side = turn > 0 ? -half : half;
  const first = {
    x: at.x - into.y * side,
    y: at.y + into.x * side
  };
  const second = {
    x: at.x - out.y * side,
    y: at.y + out.x * side
  };
  const cosine = into.x * out.x + into.y * out.y;
  // The miter's length over the line's width
  const ratio = 1 / Math.sqrt(Math.max(Number.EPSILON, (1 + cosine) / 2));
  const isMiter = style.lineJoin === "miter" && ratio <= style.miterLimit;
  if (!isMiter) {
    return isInPolygon({
      point,
      polygon: [at, first, second]
    });
  }

  const reach = ((second.x - first.x) * out.y - (second.y - first.y) * out.x) / turn;
  const tip = {
    x: first.x + into.x * reach,
    y: first.y + into.y * reach
  };
  return isInPolygon({
    point,
    polygon: [at, first, tip, second]
  });
}

/** Whether the point is within half the width beside the segment, between its ends. */
function isBeside({ point, from, to, half }: Record<"point" | "from" | "to", Point> & { half: number }) {
  const along = direction({
    from,
    to
  });
  const x = point.x - from.x;
  const y = point.y - from.y;
  const forward = x * along.x + y * along.y;
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  return forward >= 0 && forward <= length && Math.abs(y * along.x - x * along.y) <= half;
}

/** Whether the point is in the cap an open line adds past `end`, coming from `before`. */
function isInCap({ point, before, end, style }: Record<"point" | "before" | "end", Point> & { style: StrokeStyle }) {
  const half = style.lineWidth / 2;
  if (style.lineCap === "round") {
    return Math.hypot(point.x - end.x, point.y - end.y) <= half;
  }

  const out = direction({
    from: before,
    to: end
  });
  return isBeside({
    point,
    from: end,
    to: {
      x: end.x + out.x * half,
      y: end.y + out.y * half
    },
    half
  });
}

function isInLine({ point, line, style }: { point: Point; line: Polyline; style: StrokeStyle }) {
  const points = line.points.filter((next, index) => {
    const previous = line.points[index - 1];
    return !previous || previous.x !== next.x || previous.y !== next.y;
  });
  const count = line.isClosed ? points.length : points.length - 1;
  for (let index = 0; index < count; index++) {
    const from = points[index] ?? point;
    const to = points[(index + 1) % points.length] ?? point;
    const isOnBody = isBeside({
      point,
      from,
      to,
      half: style.lineWidth / 2
    });
    if (isOnBody) {
      return true;
    }

    const after = points[(index + 2) % points.length];
    const hasJoin = after !== undefined && (line.isClosed || index + 1 < count);
    const isOnJoin =
      hasJoin &&
      isInJoin({
        point,
        before: from,
        at: to,
        after,
        style
      });
    if (isOnJoin) {
      return true;
    }
  }

  const [start, second] = points;
  const end = points.at(-1);
  const previous = points.at(-2);
  const isCapped = !line.isClosed && style.lineCap !== "butt" && start && second && end && previous;
  if (!isCapped) {
    return false;
  }

  return (
    isInCap({
      point,
      before: second,
      end: start,
      style
    }) ||
    isInCap({
      point,
      before: previous,
      end,
      style
    })
  );
}

/** The web's `isPointInStroke` over a path in the coordinates the line width is measured in. */
export function isInStroke({ path, point, style }: { path: PathData; point: Point; style: StrokeStyle }) {
  const isDrawn = path.segments().some(({ verb }) => verb !== PathVerb.MOVE);
  return (
    isDrawn &&
    flatten(path).some(line =>
      dashed({
        line,
        style
      }).some(piece =>
        isInLine({
          point,
          line: piece,
          style
        })
      )
    )
  );
}
