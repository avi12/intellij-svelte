const LENGTH = /^(-?\d*\.?\d+)px$/u;
const HEX_COLOR = /^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/iu;
const FUNCTION_COLOR = /^rgba?\((.+)\)$/iu;
const BYTE = 255;
const HEX_RADIX = 16;
const FULL_PERCENT = 100;
const NAMED_COLORS: Readonly<Record<string, string>> = {
  black: "#000000",
  white: "#ffffff",
  red: "#ff0000",
  green: "#008000",
  blue: "#0000ff",
  yellow: "#ffff00",
  orange: "#ffa500",
  gray: "#808080",
  grey: "#808080",
  transparent: "#00000000"
};

/**
 * Splits a value at the spaces outside parentheses and quotes: `1fr repeat(2, 10px)` is two parts.
 *
 * @param value - The text of a declaration's value.
 * @returns The parts, trimmed.
 */
export function splitValue(value: string) {
  const parts: string[] = [];
  let depth = 0;
  let quote = "";
  let current = "";
  for (const character of value.trim()) {
    const isQuote = character === '"' || character === "'";
    if (isQuote) {
      quote = quote === character ? "" : quote || character;
    }

    const isOutside = quote === "";
    depth += isOutside && character === "(" ? 1 : 0;
    depth -= isOutside && character === ")" ? 1 : 0;
    const isSeparator = isOutside && depth === 0 && /\s/u.test(character);
    if (!isSeparator) {
      current += character;
      continue;
    }

    if (current) {
      parts.push(current);
    }

    current = "";
  }

  if (current) {
    parts.push(current);
  }

  return parts;
}

/**
 * Reads a length: `0` or a number of `px`, the one unit the IDE's scale can take.
 *
 * @param text - One value.
 * @returns The pixels, or `null` when the text is anything else.
 */
export function parseLength(text: string) {
  if (text === "0") {
    return 0;
  }

  const match = LENGTH.exec(text);
  return match ? Number(match[1]) : null;
}

function clampByte(number: number) {
  return Math.min(BYTE, Math.max(0, Math.round(number)));
}

function channelOf(text: string) {
  const number = Number.parseFloat(text);
  if (Number.isNaN(number)) {
    return null;
  }

  return clampByte(text.endsWith("%") ? (number * BYTE) / FULL_PERCENT : number);
}

function alphaOf(text: string | undefined) {
  if (text === undefined) {
    return BYTE;
  }

  const number = Number.parseFloat(text);
  if (Number.isNaN(number)) {
    return null;
  }

  return clampByte(text.endsWith("%") ? (number * BYTE) / FULL_PERCENT : number * BYTE);
}

function hexOf(byte: number) {
  return byte.toString(HEX_RADIX).padStart(2, "0");
}

function parseFunctionColor(body: string) {
  const parts = body.split(/[\s,/]+/u).filter(Boolean);
  const [red, green, blue] = parts.slice(0, 3).map(channelOf);
  const alpha = alphaOf(parts[3]);
  const isValid = red != null && green != null && blue != null && alpha !== null;
  if (!isValid) {
    return null;
  }

  const isOpaque = alpha === BYTE;
  return `#${hexOf(red)}${hexOf(green)}${hexOf(blue)}${isOpaque ? "" : hexOf(alpha)}`;
}

function expandShortHex(digits: string) {
  const isShort = digits.length <= 4;
  return isShort
    ? digits
        .split("")
        .map(digit => digit + digit)
        .join("")
    : digits;
}

/**
 * Reads a color: `#rgb`, `#rrggbb`, `#rrggbbaa`, `rgb()`, `rgba()` or a few names.
 *
 * @param text - One value.
 * @returns `#rrggbb` or `#rrggbbaa` in lower case, or `null` when the text is anything else.
 */
export function parseColor(text: string) {
  const value = text.trim().toLowerCase();
  const named = NAMED_COLORS[value];
  if (named) {
    return named;
  }

  const digits = HEX_COLOR.exec(value)?.[1];
  if (digits) {
    return `#${expandShortHex(digits)}`;
  }

  const body = FUNCTION_COLOR.exec(value)?.[1];
  return body ? parseFunctionColor(body) : null;
}

// The functions of a value the engine evaluates before the property reads it: `calc()`, `min()`, `max()`,
// `clamp()` over px and plain numbers, `light-dark()` for the IDE's theme, and `color-mix()` in sRGB. One that
// cannot be evaluated (a `%` or an `em`, a color that is not one the engine reads) stays as written, and the
// property then says what it cannot read.
const CALL = /(?<![\w-])(calc|min|max|clamp|light-dark|color-mix)\(/gu;
const NUMBER = /^(-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)([a-z%]*)/iu;
const PIXEL_UNIT = "px";
const HELD = "\u0001";
const PRECISION = 1000;
const HALF = 50;
const COLOR_MIX_SPACE = /^in\s+srgb$/iu;
const PERCENT_SUFFIX = /\s+(-?\d*\.?\d+)%$/u;
const MIXED_ARGUMENTS = 3;

class EvaluationError extends Error {}

interface Quantity {
  readonly amount: number;
  readonly unit: string;
}

function closeParenOf({ text, open }: { text: string; open: number }) {
  let depth = 0;
  for (let index = open; index < text.length; index += 1) {
    depth += text[index] === "(" ? 1 : 0;
    depth -= text[index] === ")" ? 1 : 0;

    if (depth === 0) {
      return index;
    }
  }

  return text.length;
}

function topLevelArguments(text: string) {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const character of text) {
    depth += character === "(" ? 1 : 0;
    depth -= character === ")" ? 1 : 0;

    if (character === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
    } else {
      current += character;
    }
  }

  parts.push(current.trim());
  return parts;
}

// Recursive descent over `+ - * /`, parentheses and numbers with a unit.
class ExpressionReader {
  private cursor = 0;
  private readonly expression: string;

  constructor(expression: string) {
    this.expression = expression;
  }

  read() {
    const result = this.sum();
    this.skip();

    if (this.cursor < this.expression.length) {
      throw new EvaluationError(this.expression);
    }

    return result;
  }

  private skip() {
    while (this.expression[this.cursor] === " ") {
      this.cursor += 1;
    }
  }

  private peek() {
    this.skip();
    return this.expression[this.cursor];
  }

  private factor(): Quantity {
    if (this.peek() === "(") {
      this.cursor += 1;
      const inner = this.sum();
      this.skip();
      this.cursor += 1;
      return inner;
    }

    const token = NUMBER.exec(this.expression.slice(this.cursor));
    if (token === null) {
      throw new EvaluationError(this.expression);
    }

    this.cursor += token[0].length;
    const unit = (token[2] ?? "").toLowerCase();
    const isKnown = unit === "" || unit === PIXEL_UNIT;
    if (!isKnown) {
      throw new EvaluationError(this.expression);
    }

    return {
      amount: Number.parseFloat(token[1] ?? ""),
      unit
    };
  }

  private product(): Quantity {
    let left = this.factor();
    for (let operator = this.peek(); operator === "*" || operator === "/"; operator = this.peek()) {
      this.cursor += 1;
      const right = this.factor();
      const isDivision = operator === "/";
      const isValid = isDivision ? right.unit === "" : left.unit === "" || right.unit === "";
      if (!isValid) {
        throw new EvaluationError(this.expression);
      }

      left = {
        amount: isDivision ? left.amount / right.amount : left.amount * right.amount,
        unit: left.unit || right.unit
      };
    }

    return left;
  }

  private sum(): Quantity {
    let left = this.product();
    for (let operator = this.peek(); operator === "+" || operator === "-"; operator = this.peek()) {
      this.cursor += 1;
      const right = this.product();
      if (right.unit !== left.unit) {
        throw new EvaluationError(this.expression);
      }

      left = {
        amount: left.amount + (operator === "-" ? -right.amount : right.amount),
        unit: left.unit
      };
    }

    return left;
  }
}

function quantityOf(expression: string) {
  return new ExpressionReader(expression).read();
}

function formatQuantity({ amount, unit }: Quantity) {
  return `${Math.round(amount * PRECISION) / PRECISION}${unit}`;
}

function channelsOf(text: string) {
  const color = parseColor(text);
  if (color === null) {
    throw new EvaluationError(text);
  }

  const digits = color.slice(1);
  const bytes = [0, 2, 4, 6].map(offset =>
    digits.length > offset ? Number.parseInt(digits.slice(offset, offset + 2), HEX_RADIX) : BYTE
  );
  return bytes;
}

function mixOperand(part: string) {
  const percent = PERCENT_SUFFIX.exec(part);
  return {
    channels: channelsOf(percent ? part.slice(0, percent.index) : part),
    share: percent ? Number(percent[1]) : null
  };
}

function colorMix(parts: readonly string[]) {
  const [space = "", ...colors] = parts;
  const isMixable = COLOR_MIX_SPACE.test(space) && colors.length === 2;
  if (!isMixable) {
    throw new EvaluationError(space);
  }

  const [first, second] = colors.map(mixOperand);
  if (first === undefined || second === undefined) {
    throw new EvaluationError(space);
  }

  const known = first.share ?? (second.share === null ? HALF : FULL_PERCENT - second.share);
  const other = second.share ?? FULL_PERCENT - known;
  const total = known + other;
  const weights = [known / total, other / total];
  const [firstWeight = 0, secondWeight = 0] = weights;
  const [alphaA = BYTE, alphaB = BYTE] = [first.channels[3], second.channels[3]];
  const alpha = alphaA * firstWeight + alphaB * secondWeight;
  const mixed = [0, 1, 2].map(index => {
    const premultiplied =
      (first.channels[index] ?? 0) * alphaA * firstWeight + (second.channels[index] ?? 0) * alphaB * secondWeight;
    return alpha === 0 ? 0 : clampByte(premultiplied / alpha);
  });
  const isOpaque = Math.round(alpha) === BYTE;
  return `#${mixed.map(hexOf).join("")}${isOpaque ? "" : hexOf(clampByte(alpha))}`;
}

function callResult({ name, inner, isDark }: { name: string; inner: string; isDark: boolean }) {
  const parts = topLevelArguments(inner);
  try {
    if (name === "light-dark") {
      return (isDark ? parts[1] : parts[0]) ?? null;
    }

    if (name === "color-mix") {
      return colorMix(parts);
    }

    if (name === "calc") {
      return formatQuantity(quantityOf(inner));
    }

    const quantities = parts.map(quantityOf);
    const [first] = quantities;
    const isSameUnit = first !== undefined && quantities.every(quantity => quantity.unit === first.unit);
    const isMalformed = !isSameUnit || (name === "clamp" && quantities.length !== MIXED_ARGUMENTS);
    if (isMalformed) {
      return null;
    }

    const amounts = quantities.map(quantity => quantity.amount);
    const [low = 0, preferred = 0, high = 0] = amounts;
    const amount =
      name === "clamp" ? Math.max(low, Math.min(preferred, high)) : Math[name === "min" ? "min" : "max"](...amounts);
    return formatQuantity({
      amount,
      unit: first.unit
    });
  } catch (error) {
    if (error instanceof EvaluationError) {
      return null;
    }

    throw error;
  }
}

/**
 * Evaluates the functions of a value the engine can: `calc()`, `min()`, `max()` and `clamp()` over px and numbers,
 * `light-dark()` for the theme, and `color-mix(in srgb, ...)`; anything else is left as written.
 *
 * @param options - The value (after `var()` is substituted) and whether the IDE's theme is dark.
 * @returns The value with those calls replaced by what they come to.
 */
export function evaluateValue({ value, isDark }: { value: string; isDark: boolean }) {
  let text = value;
  // The last call that starts holds no other call, so calls are evaluated from the inside out; one that cannot be
  // evaluated is marked so it is not found again.
  for (let match = [...text.matchAll(CALL)].at(-1); match !== undefined; match = [...text.matchAll(CALL)].at(-1)) {
    const open = match.index + match[0].length - 1;
    const close = closeParenOf({
      text,
      open
    });
    const name = match[1] ?? "";
    const inner = text.slice(open + 1, close);
    const result = callResult({
      name,
      inner,
      isDark
    });
    text = `${text.slice(0, match.index)}${result ?? `${name}${HELD}(${inner})`}${text.slice(close + 1)}`;
  }

  return text.replaceAll(HELD, "");
}
