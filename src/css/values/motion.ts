import { fail, succeed } from "./result.ts";
import { splitValue } from "./value.ts";
import { EngineKey, WireKey } from "./wire-keys.ts";

// `transition` and `animation`: what the host can move. The host runs the motion from these values (a timer on
// the Swing side), never the app per frame; this file only turns the text into the keys it reads.

const MILLISECONDS_PER_SECOND = 1000;
const BEZIER_POINTS = 4;
const ALL = "all";
const INFINITE = "infinite";
const TIME = /^(-?\d*\.?\d+)(ms|s)$/u;
const COUNT = /^\d*\.?\d+$/u;
const CUBIC_BEZIER = /^cubic-bezier\(([^)]+)\)$/u;

// The curves CSS names, as the control points of their `cubic-bezier()`.
const EASINGS: Readonly<Record<string, readonly number[]>> = {
  linear: [0, 0, 1, 1],
  ease: [0.25, 0.1, 0.25, 1],
  "ease-in": [0.42, 0, 1, 1],
  "ease-out": [0, 0, 0.58, 1],
  "ease-in-out": [0.42, 0, 0.58, 1]
};
const DEFAULT_EASING = EASINGS["ease"] ?? [];
const DIRECTIONS = ["normal", "reverse", "alternate", "alternate-reverse"] as const;
const FILLS = ["none", "forwards", "backwards", "both"] as const;
const NO_ANIMATION = "none";

/**
 * What can move, by the CSS property that names it: the style keys it changes. Both a transition and a keyframe
 * read this, and only these (a percent size has no pixel value to move between).
 */
export const ANIMATABLE: Readonly<Record<string, readonly string[]>> = {
  width: [WireKey.WIDTH],
  height: [WireKey.HEIGHT],
  "min-width": [WireKey.MIN_WIDTH],
  "min-height": [WireKey.MIN_HEIGHT],
  "max-width": [WireKey.MAX_WIDTH],
  "max-height": [WireKey.MAX_HEIGHT],
  margin: [WireKey.MARGIN_TOP, WireKey.MARGIN_RIGHT, WireKey.MARGIN_BOTTOM, WireKey.MARGIN_LEFT],
  "margin-top": [WireKey.MARGIN_TOP],
  "margin-right": [WireKey.MARGIN_RIGHT],
  "margin-bottom": [WireKey.MARGIN_BOTTOM],
  "margin-left": [WireKey.MARGIN_LEFT],
  padding: [WireKey.PADDING_TOP, WireKey.PADDING_RIGHT, WireKey.PADDING_BOTTOM, WireKey.PADDING_LEFT],
  "padding-top": [WireKey.PADDING_TOP],
  "padding-right": [WireKey.PADDING_RIGHT],
  "padding-bottom": [WireKey.PADDING_BOTTOM],
  "padding-left": [WireKey.PADDING_LEFT],
  color: [WireKey.COLOR],
  "background-color": [WireKey.BACKGROUND_COLOR],
  "font-size": [WireKey.FONT_SIZE]
};

/** The style keys a keyframe may set: the ones that can move. */
export const ANIMATABLE_KEYS: ReadonlySet<string> = new Set(Object.values(ANIMATABLE).flat());

/**
 * Reads a time.
 *
 * @param text - `200ms` or `0.2s`.
 * @returns The milliseconds, or `null` for anything else.
 */
function milliseconds(text: string) {
  const [, amount, unit] = TIME.exec(text) ?? [];
  return amount === undefined ? null : Number(amount) * (unit === "s" ? MILLISECONDS_PER_SECOND : 1);
}

/**
 * Reads a timing function.
 *
 * @param text - A keyword (`ease-out`) or `cubic-bezier(x1, y1, x2, y2)`.
 * @returns The four control points, or `undefined` for anything else.
 */
function easingPoints(text: string) {
  const written = CUBIC_BEZIER.exec(text)?.[1]
    ?.split(",")
    .map(point => Number(point.trim()));
  if (written === undefined) {
    return EASINGS[text];
  }

  // The first and third points are moments in time, which CSS keeps between 0 and 1.
  const isCurve =
    written.length === BEZIER_POINTS &&
    written.every((point, index) => {
      const isMoment = index % 2 === 0;
      const isInRange = point >= 0 && point <= 1;
      return Number.isFinite(point) && (!isMoment || isInRange);
    });
  return isCurve ? written : undefined;
}

// A list split at the commas outside parentheses.
function splitCommas(value: string) {
  const items: string[] = [];
  let depth = 0;
  let current = "";
  for (const character of value) {
    depth += character === "(" ? 1 : 0;
    depth -= character === ")" ? 1 : 0;

    if (character === "," && depth === 0) {
      items.push(current.trim());
      current = "";
    } else {
      current += character;
    }
  }

  items.push(current.trim());
  return items;
}

/**
 * `transition: height 180ms ease-out, width 1s 100ms, margin 200ms`, or `none`. Each entry of the list becomes one
 * line `<key> <ms> <x1> <y1> <x2> <y2> <delay ms>` for every style key it moves (`all` stays one line).
 *
 * @param value - The declaration's value.
 * @returns The `transitions` key.
 */
export function transition(value: string) {
  const lower = value.trim().toLowerCase();
  if (lower === NO_ANIMATION) {
    return succeed({ [WireKey.TRANSITIONS]: null });
  }

  const lines: string[] = [];
  for (const item of splitCommas(lower)) {
    const entry = transitionEntry(item);
    if (typeof entry === "string") {
      return fail(`"${item}" is not "<property> <time> [easing] [delay]" (${entry})`);
    }

    lines.push(...entry);
  }

  return succeed({ [WireKey.TRANSITIONS]: lines });
}

function transitionEntry(item: string) {
  let property: string | undefined;
  let easing: readonly number[] | undefined;
  const times: number[] = [];
  for (const part of splitValue(item)) {
    const time = milliseconds(part);
    const points = easingPoints(part);
    if (time !== null) {
      times.push(time);
    } else if (points !== undefined) {
      easing = points;
    } else if (property === undefined) {
      property = part;
    } else {
      return `"${part}" is not a time or an easing`;
    }
  }

  const [duration, delay = 0] = times;
  if (property === undefined || duration === undefined) {
    return "a property and a time are needed";
  }

  const keys = property === ALL ? [ALL] : ANIMATABLE[property];
  if (keys === undefined) {
    return `"${property}" cannot move (it can: all, ${Object.keys(ANIMATABLE).join(", ")})`;
  }

  return keys.map(key => [key, duration, ...(easing ?? DEFAULT_EASING), delay].join(" "));
}

interface AnimationParts {
  name: string | null;
  duration: number;
  delay: number;
  easing: readonly number[];
  iterations: number | typeof INFINITE;
  direction: string;
  fill: string;
}

function choiceOf<Value extends string>({ list, text }: { list: readonly Value[]; text: string }) {
  return list.find(item => item === text);
}

// One word of the `animation` shorthand, written into `parts`; the reason when it is none of them.
function readAnimationWord({ part, parts, times }: { part: string; parts: AnimationParts; times: number[] }) {
  const time = milliseconds(part);
  const points = easingPoints(part);
  if (time !== null) {
    times.push(time);
  } else if (points !== undefined) {
    parts.easing = points;
  } else if (part === INFINITE || COUNT.test(part)) {
    parts.iterations = part === INFINITE ? INFINITE : Number(part);
  } else if (
    choiceOf({
      list: DIRECTIONS,
      text: part
    }) !== undefined
  ) {
    parts.direction = part;
  } else if (
    choiceOf({
      list: FILLS,
      text: part
    }) !== undefined
  ) {
    parts.fill = part;
  } else if (parts.name === null) {
    parts.name = part;
  } else {
    return `"${part}" is not a time, an easing, a count, a direction or a fill`;
  }

  return null;
}

function animationKeys(parts: AnimationParts) {
  return {
    [EngineKey.ANIMATION_NAME]: parts.name === NO_ANIMATION ? null : parts.name,
    [WireKey.ANIMATION_DURATION]: parts.duration,
    [WireKey.ANIMATION_DELAY]: parts.delay,
    [WireKey.ANIMATION_EASING]: parts.easing.map(String),
    [WireKey.ANIMATION_ITERATIONS]: String(parts.iterations),
    [WireKey.ANIMATION_DIRECTION]: parts.direction,
    [WireKey.ANIMATION_FILL]: parts.fill
  };
}

/**
 * `animation: pulse 1.2s ease-in-out 100ms infinite alternate both`, in any order (one animation, not a list).
 *
 * @param value - The declaration's value.
 * @returns The `animation*` keys; all of them again, so a shorthand resets what an earlier longhand set.
 */
export function animation(value: string) {
  if (splitCommas(value).length > 1) {
    return fail("only one animation is supported, not a list");
  }

  const parts: AnimationParts = {
    name: null,
    duration: 0,
    delay: 0,
    easing: DEFAULT_EASING,
    iterations: 1,
    direction: "normal",
    fill: "none"
  };
  const times: number[] = [];
  const lower = value.trim().toLowerCase();
  for (const part of splitValue(lower)) {
    const reason = readAnimationWord({
      part,
      parts,
      times
    });
    if (reason !== null) {
      return fail(reason);
    }
  }

  [parts.duration = 0, parts.delay = 0] = times;

  // `none` is a fill mode too, but alone it turns the animation off
  if (lower === NO_ANIMATION) {
    parts.name = NO_ANIMATION;
  }

  return parts.name === null ? fail("an animation needs a @keyframes name") : succeed(animationKeys(parts));
}

/**
 * Reads one `animation-*` longhand.
 *
 * @param options - The key it sets and its value.
 * @returns The key.
 */
export function animationLonghand({ key, value }: { key: string; value: string }) {
  const text = value.trim().toLowerCase();
  const time = milliseconds(text);
  const points = easingPoints(text);
  const isName = /^[a-z_-][\w-]*$/u.test(text);
  const isCount = text === INFINITE || COUNT.test(text);
  switch (key) {
    case EngineKey.ANIMATION_NAME:
      return isName ? succeed({ [key]: text === NO_ANIMATION ? null : text }) : fail(`"${value}" is not a name`);
    case WireKey.ANIMATION_DURATION:
    case WireKey.ANIMATION_DELAY:
      return time === null ? fail(`"${value}" is not a time`) : succeed({ [key]: time });
    case WireKey.ANIMATION_EASING:
      return points === undefined ? fail(`"${value}" is not an easing`) : succeed({ [key]: points.map(String) });
    case WireKey.ANIMATION_ITERATIONS:
      return isCount ? succeed({ [key]: text }) : fail(`"${value}" is not a count or infinite`);
    case WireKey.ANIMATION_DIRECTION:
      return keywordOf({
        key,
        list: DIRECTIONS,
        text
      });
    default:
      return keywordOf({
        key,
        list: FILLS,
        text
      });
  }
}

function keywordOf({ key, list, text }: { key: string; list: readonly string[]; text: string }) {
  const found = choiceOf({
    list,
    text
  });
  return found === undefined ? fail(`"${text}" is not ${list.join(", ")}`) : succeed({ [key]: found });
}
