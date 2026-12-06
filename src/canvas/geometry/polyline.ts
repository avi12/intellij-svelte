// A path as straight lines, and those lines cut by dashes: what the hit tests walk.

import type { CanvasLineCap, CanvasLineJoin } from "#src/canvas/context/enums.js";

import { type PathData, PathVerb } from "./path-data.ts";

const PIXELS_PER_STEP = 2;
const MIN_STEPS = 4;
const MAX_STEPS = 128;
const ORIGIN = {
  x: 0,
  y: 0
};

/** A place in the plane. */
export interface Point {
  readonly x: number;
  readonly y: number;
}

/** One subpath as a line through its points. */
export interface Polyline {
  readonly points: Point[];
  isClosed: boolean;
}

/** The settings `isPointInStroke` reads. */
export interface StrokeStyle {
  readonly lineWidth: number;
  readonly lineCap: CanvasLineCap;
  readonly lineJoin: CanvasLineJoin;
  readonly miterLimit: number;
  readonly lineDash: readonly number[];
  readonly lineDashOffset: number;
}

/** The unit direction from one point to another. */
export function direction({ from, to }: { from: Point; to: Point }) {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return {
    x: (to.x - from.x) / length,
    y: (to.y - from.y) / length
  };
}

/** A point of the curve through `controls` at `share` of the way (de Casteljau). */
function onCurve({ controls, share }: { controls: readonly Point[]; share: number }) {
  let points = controls;
  while (points.length > 1) {
    points = points.slice(1).map((next, index) => {
      const previous = points[index] ?? next;
      return {
        x: previous.x + (next.x - previous.x) * share,
        y: previous.y + (next.y - previous.y) * share
      };
    });
  }

  const [point = ORIGIN] = points;
  return point;
}

function pointsOf(values: readonly number[]) {
  const points: Point[] = [];
  for (let index = 0; index < values.length; index += 2) {
    points.push({
      x: values[index] ?? 0,
      y: values[index + 1] ?? 0
    });
  }

  return points;
}

/** Walks a curve into `line`, in steps short enough for the pointer. */
function addCurve({ line, controls }: { line: Polyline; controls: readonly Point[] }) {
  let length = 0;
  for (const [index, point] of controls.slice(1).entries()) {
    const previous = controls[index] ?? point;
    length += Math.hypot(point.x - previous.x, point.y - previous.y);
  }

  const steps = Math.min(MAX_STEPS, Math.max(MIN_STEPS, Math.ceil(length / PIXELS_PER_STEP)));
  for (let step = 1; step <= steps; step++) {
    line.points.push(
      onCurve({
        controls,
        share: step / steps
      })
    );
  }
}

/** The path as straight lines. */
export function flatten(path: PathData) {
  const lines: Polyline[] = [];
  let line: Polyline | null = null;
  function begin(point: Point) {
    const next: Polyline = {
      points: [point],
      isClosed: false
    };
    lines.push(next);
    return next;
  }

  for (const { verb, points: values } of path.segments()) {
    if (verb === PathVerb.CLOSE) {
      const [start] = line?.points ?? [];
      if (line && start) {
        line.isClosed = true;
        line = begin(start);
      }

      continue;
    }

    const points = pointsOf(values);
    const end = points.at(-1);
    if (!end) {
      continue;
    }

    const from = line?.points.at(-1);
    const isStart = verb === PathVerb.MOVE || !from;
    const isFresh = !line || isStart;
    if (isFresh) {
      line = begin(end);
    } else if (verb === PathVerb.LINE) {
      line?.points.push(end);
    } else if (line) {
      addCurve({
        line,
        controls: [from ?? end, ...points]
      });
    }
  }

  return lines;
}

/** Where the dashes are at the start of a line: which one, and how much of it is left. */
function dashStart({ style, period }: { style: StrokeStyle; period: number }) {
  const { lineDash, lineDashOffset } = style;
  let index = 0;
  let passed = ((lineDashOffset % period) + period) % period;
  while (passed >= (lineDash[index] ?? 0)) {
    passed -= lineDash[index] ?? 0;
    index = (index + 1) % lineDash.length;
  }

  return {
    index,
    remaining: (lineDash[index] ?? 0) - passed
  };
}

/** The pieces of a line that its dashes draw; the line itself when it has none. */
export function dashed({ line, style }: { line: Polyline; style: StrokeStyle }) {
  const { lineDash } = style;
  const period = lineDash.reduce((sum, length) => sum + length, 0);
  const isSolid = period <= 0;
  if (isSolid) {
    return [line];
  }

  const points = line.isClosed ? [...line.points, ...line.points.slice(0, 1)] : line.points;
  let { index, remaining } = dashStart({
    style,
    period
  });
  const pieces: Polyline[] = [];
  // A dash that is on starts a piece at the pen

  let piece: Point[] | null = null;
  let [from] = points;
  for (const to of points.slice(1)) {
    while (from) {
      if (index % 2 === 0 && !piece) {
        piece = [from];
        pieces.push({
          points: piece,
          isClosed: false
        });
      }

      const length = Math.hypot(to.x - from.x, to.y - from.y);
      const isWithin = length < remaining;
      if (isWithin) {
        remaining -= length;
        piece?.push(to);
        break;
      }

      const share: number = length === 0 ? 0 : remaining / length;
      const cut: Point = {
        x: from.x + (to.x - from.x) * share,
        y: from.y + (to.y - from.y) * share
      };
      piece?.push(cut);
      piece = null;
      index = (index + 1) % lineDash.length;
      remaining = lineDash[index] ?? 0;
      from = cut;
    }

    from = to;
  }

  return pieces;
}
