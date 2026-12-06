// SVG path data, as `new Path2D("M0 0L10 10")` takes it.

import type { CanvasPath } from "./canvas-path.ts";

const TOKEN = /[a-z]|[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/giu;
const COMMAND = /^[a-z]$/iu;
/** The numbers each command takes. */
const ARITY: Readonly<Record<string, number>> = {
  M: 2,
  L: 2,
  H: 1,
  V: 1,
  C: 6,
  S: 4,
  Q: 4,
  T: 2,
  A: 7,
  Z: 0
};
const DEGREES_PER_HALF_TURN = 180;
const FULL_TURN = Math.PI * 2;
/** Where the end point of a `C` and of an `A` lies among their numbers. */
const LAST_OF_CUBIC = 4;
const LAST_OF_ARC = 5;

interface Point {
  readonly x: number;
  readonly y: number;
}

/** Where the pen is between two commands. */
interface Pen {
  current: Point;
  start: Point;
  /** The control point a smooth command mirrors, and the kind of curve that left it. */
  control: Point | null;
  curve: string;
}

/** The arc command's endpoints as the center form `ellipse` takes (SVG 2, appendix B.2). */
function arcOf({ path, from, values, to }: { path: CanvasPath; from: Point; values: readonly number[]; to: Point }) {
  const [radiusX = 0, radiusY = 0, degrees = 0, large = 0, sweep = 0] = values;
  let wide = Math.abs(radiusX);
  let tall = Math.abs(radiusY);
  const isLine = wide === 0 || tall === 0;
  if (isLine) {
    path.lineTo(to.x, to.y);
    return;
  }

  const rotation = (degrees * Math.PI) / DEGREES_PER_HALF_TURN;
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  const halfX = (from.x - to.x) / 2;
  const halfY = (from.y - to.y) / 2;
  const x = cos * halfX + sin * halfY;
  const y = cos * halfY - sin * halfX;
  const stretch = Math.sqrt(Math.max(1, (x / wide) ** 2 + (y / tall) ** 2));
  wide *= stretch;
  tall *= stretch;
  const spread = (wide * y) ** 2 + (tall * x) ** 2;
  const side = large === sweep ? -1 : 1;
  const scale = spread === 0 ? 0 : side * Math.sqrt(Math.max(0, (wide * tall) ** 2 / spread - 1));
  const centerX = (scale * wide * y) / tall;
  const centerY = (-scale * tall * x) / wide;
  const start = Math.atan2((y - centerY) / tall, (x - centerX) / wide);
  const end = Math.atan2((-y - centerY) / tall, (-x - centerX) / wide);
  path.ellipse(
    cos * centerX - sin * centerY + (from.x + to.x) / 2,
    sin * centerX + cos * centerY + (from.y + to.y) / 2,
    wide,
    tall,
    rotation,
    start,
    // A short way round that came out as no turn at all is a full one the other way
    end === start ? start + FULL_TURN : end,
    sweep === 0
  );
}

/** Draws one command and leaves the pen where it ends. */
function drawCommand({
  path,
  pen,
  command,
  values
}: {
  path: CanvasPath;
  pen: Pen;
  command: string;
  values: readonly number[];
}) {
  const name = command.toUpperCase();
  const { current } = pen;
  const origin =
    command === name
      ? {
          x: 0,
          y: 0
        }
      : current;
  const [first = 0] = values;
  // A point the command names, counted from the pen for a lowercase one
  function point(index: number) {
    return {
      x: origin.x + (values[index] ?? 0),
      y: origin.y + (values[index + 1] ?? 0)
    };
  }

  function mirrored(kind: string) {
    const { control, curve } = pen;
    const isMirrored = control && curve === kind;
    return isMirrored
      ? {
          x: current.x + current.x - control.x,
          y: current.y + current.y - control.y
        }
      : current;
  }

  let control: Point | null = null;
  let kind = name;
  let end: Point = point(0);
  if (name === "M") {
    path.moveTo(end.x, end.y);
    pen.start = end;
  } else if (name === "L") {
    path.lineTo(end.x, end.y);
  } else if (name === "H" || name === "V") {
    end =
      name === "H"
        ? {
            x: origin.x + first,
            y: current.y
          }
        : {
            x: current.x,
            y: origin.y + first
          };
    path.lineTo(end.x, end.y);
  } else if (name === "C" || name === "S") {
    const isFull = name === "C";
    const leading = isFull ? point(0) : mirrored("C");
    control = point(isFull ? 2 : 0);
    end = point(isFull ? LAST_OF_CUBIC : 2);
    kind = "C";
    path.bezierCurveTo(leading.x, leading.y, control.x, control.y, end.x, end.y);
  } else if (name === "Q" || name === "T") {
    const isFull = name === "Q";
    control = isFull ? point(0) : mirrored("Q");
    end = point(isFull ? 2 : 0);
    kind = "Q";
    path.quadraticCurveTo(control.x, control.y, end.x, end.y);
  } else if (name === "A") {
    end = point(LAST_OF_ARC);
    arcOf({
      path,
      from: current,
      values,
      to: end
    });
  } else {
    path.closePath();
    end = pen.start;
  }

  pen.current = end;
  pen.control = control;
  pen.curve = kind;
}

/** Draws SVG path data onto `path`, up to the first thing it cannot read, as a browser does. */
export function drawSvgPath({ path, data }: { path: CanvasPath; data: string }) {
  const tokens = data.match(TOKEN) ?? [];
  const origin = {
    x: 0,
    y: 0
  };
  const pen: Pen = {
    current: origin,
    start: origin,
    control: null,
    curve: ""
  };
  let next = 0;
  let command = "";
  while (next < tokens.length) {
    const token = tokens[next] ?? "";
    if (COMMAND.test(token)) {
      command = token;
      next++;
    }

    const name = command.toUpperCase();
    const arity = ARITY[name];
    const values = tokens.slice(next, next + (arity ?? 0)).map(Number);
    // A path starts with a move
    const isStarted = pen.curve !== "" || name === "M";
    const isReadable = arity !== undefined && isStarted && values.length === arity && values.every(Number.isFinite);
    if (!isReadable) {
      return;
    }

    next += arity;
    drawCommand({
      path,
      pen,
      command,
      values
    });

    // Further pairs after a move are lines
    if (name === "M") {
      command = command === name ? "L" : "l";
    }
  }
}
