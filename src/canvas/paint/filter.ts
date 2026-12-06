// The CSS `filter` functions, as numbers the host reads.

import { parseColor } from "./color.ts";

/** The functions, in the order the host numbers them. */
const FILTERS = [
  "blur",
  "brightness",
  "contrast",
  "grayscale",
  "hue-rotate",
  "invert",
  "opacity",
  "saturate",
  "sepia",
  "drop-shadow"
] as const;

const CALL = /\s*(?<name>[a-z-]+)\((?<body>(?:[^()]|\([^()]*\))*)\)\s*/y;
const LENGTH = /^(?<value>[+-]?(?:\d*\.)?\d+)(?<unit>px|pt)?$/u;
const AMOUNT = /^(?<value>(?:\d*\.)?\d+)(?<percent>%)?$/u;
const ANGLE = /^(?<value>[+-]?(?:\d*\.)?\d+)(?<unit>deg|rad|grad|turn)?$/u;
/** Spaces outside the parentheses of a color. */
const BETWEEN = /\s+(?![^(]*\))/u;
const PERCENT = 100;
const PIXELS_PER_POINT = 4 / 3;
const RADIANS: Readonly<Record<string, number>> = {
  deg: Math.PI / 180,
  rad: 1,
  grad: Math.PI / 200,
  turn: Math.PI * 2
};
const BLACK = 0xff;

/** A length in CSS pixels; only zero goes without a unit. */
function lengthOf(text: string) {
  const { value, unit } = LENGTH.exec(text)?.groups ?? {};
  const number = Number(value);
  const isLength = unit !== undefined || number === 0;
  if (!isLength) {
    return null;
  }

  return unit === "pt" ? number * PIXELS_PER_POINT : number;
}

function amountOf(text: string) {
  if (text === "") {
    return 1;
  }

  const { value, percent } = AMOUNT.exec(text)?.groups ?? {};
  return value === undefined ? null : Number(value) / (percent ? PERCENT : 1);
}

function angleOf(text: string) {
  if (text === "") {
    return 0;
  }

  const { value, unit } = ANGLE.exec(text)?.groups ?? {};
  const number = Number(value);
  const radians = unit === undefined ? undefined : RADIANS[unit];
  if (radians !== undefined) {
    return number * radians;
  }

  return number === 0 ? 0 : null;
}

function blurOf(text: string) {
  const length = text === "" ? 0 : lengthOf(text);
  return length !== null && length >= 0 ? length : null;
}

/** `drop-shadow(color? x y blur? color?)` as x, y, blur and color. */
function dropShadowOf(body: string) {
  const parts = body.split(BETWEEN);
  const lengths = parts.map(lengthOf).filter(length => length !== null);
  const colors = parts.filter(part => lengthOf(part) === null);
  const [x, y, blur = 0] = lengths;
  const [color] = colors;
  const packed = color === undefined ? BLACK : parseColor(color);
  const isRead = x !== undefined && y !== undefined && blur >= 0 && lengths.length <= 3 && colors.length <= 1;
  return isRead && packed !== null ? [x, y, blur, packed] : null;
}

function argumentsOf({ name, body }: { name: (typeof FILTERS)[number]; body: string }) {
  if (name === "drop-shadow") {
    return dropShadowOf(body);
  }

  const readers: Partial<Record<(typeof FILTERS)[number], typeof amountOf>> = {
    blur: blurOf,
    "hue-rotate": angleOf
  };
  const read = readers[name] ?? amountOf;
  const value = read(body);
  return value === null ? null : [value];
}

/**
 * A CSS `filter` value as the arguments of the host's command: the count, then each function's number and values.
 *
 * @param text - Like `"blur(4px) brightness(120%)"`, or `"none"`.
 * @returns The numbers, or `null` for text that is no filter, which a context ignores as a browser does.
 * @example
 *   parseFilter("grayscale(50%)");
 */
export function parseFilter(text: string) {
  const trimmed = text.trim();
  if (trimmed === "none") {
    return [0];
  }

  const call = new RegExp(CALL);
  const values: number[] = [];
  let count = 0;
  while (call.lastIndex < trimmed.length) {
    const { name, body = "" } = call.exec(trimmed)?.groups ?? {};
    const found = FILTERS.find(filter => filter === name);
    const read =
      found &&
      argumentsOf({
        name: found,
        body: body.trim()
      });
    if (!found || !read) {
      return null;
    }

    values.push(FILTERS.indexOf(found), ...read);
    count++;
  }

  return count === 0 ? null : [count, ...values];
}
