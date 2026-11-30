import { splitList } from "#src/css/selectors/selector.js";
import { fail, succeed } from "#src/css/values/result.js";
import type { Result } from "#src/css/values/result.js";
import { parseLength, splitValue } from "#src/css/values/value.js";

import { warnUnknownFeature } from "./environment.ts";
import type { MediaEnvironment } from "./environment.ts";

// The one evaluator of media queries: `@media` in a stylesheet and `matchMedia()` both read it, against the same
// environment (`environment.ts`). A query is `and`, `or` and `not` of features in parentheses, after an optional
// media type, comma separated; a feature is `(name)`, `(name: value)`, `(min-name: value)` or the range notation
// `(400px <= width < 700px)`. A feature the IDE cannot answer is named in the reason the query is skipped, and
// matches nothing, as a browser treats a query it does not know.

/** A parsed query list: it matches when any comma-separated query does. */
export type MediaQuery = (environment: MediaEnvironment) => boolean;

type Reading = number | string;
type Test = (environment: MediaEnvironment) => boolean;
const KIND = {
  LENGTH: "length",
  RATIO: "ratio",
  RESOLUTION: "resolution",
  NUMBER: "number",
  KEYWORD: "keyword"
} as const;
type Kind = (typeof KIND)[keyof typeof KIND];

interface Feature {
  readonly kind: Kind;
  readonly isRange: boolean;
  read(environment: MediaEnvironment): Reading;
}

const DPI = 96;
const DPCM = 37.795_275_59;
const RANGE_OPERATOR = /\s*(<=|>=|<|>|=)\s*/u;
const COLON_FEATURE = /^(min-|max-)?([a-z-]+)\s*(?::\s*(.+))?$/iu;
const MEDIA_TYPES: Readonly<Record<string, boolean>> = {
  screen: true,
  all: true,
  print: false,
  speech: false
};
const RANGE_PREFIX_OPERATORS: Readonly<Record<string, string>> = {
  "min-": ">=",
  "max-": "<="
};

// What the IDE answers about the desktop it runs on and the surface the element is in. The desktop facts are
// constants of a desktop IDE (a mouse, a screen, scripting on); the rest come from the environment.
const FEATURES: Readonly<Record<string, Feature>> = {
  width: {
    kind: KIND.LENGTH,
    isRange: true,
    read: ({ width }) => width
  },
  height: {
    kind: KIND.LENGTH,
    isRange: true,
    read: ({ height }) => height
  },
  "aspect-ratio": {
    kind: KIND.RATIO,
    isRange: true,
    read: ({ width, height }) => width / height
  },
  orientation: {
    kind: KIND.KEYWORD,
    isRange: false,
    read: ({ width, height }) => (height >= width ? "portrait" : "landscape")
  },
  resolution: {
    kind: KIND.RESOLUTION,
    isRange: true,
    read: ({ scale }) => scale
  },
  "-webkit-device-pixel-ratio": {
    kind: KIND.NUMBER,
    isRange: true,
    read: ({ scale }) => scale
  },
  color: {
    kind: KIND.NUMBER,
    isRange: true,
    read: ({ colorBits }) => colorBits
  },
  "color-index": {
    kind: KIND.NUMBER,
    isRange: true,
    read: () => 0
  },
  monochrome: {
    kind: KIND.NUMBER,
    isRange: true,
    read: () => 0
  },
  "color-gamut": {
    kind: KIND.KEYWORD,
    isRange: false,
    read: () => "srgb"
  },
  "prefers-color-scheme": {
    kind: KIND.KEYWORD,
    isRange: false,
    read: ({ isDark }) => (isDark ? "dark" : "light")
  },
  "prefers-reduced-motion": {
    kind: KIND.KEYWORD,
    isRange: false,
    read: ({ isReducedMotion }) => (isReducedMotion ? "reduce" : "no-preference")
  },
  "prefers-contrast": {
    kind: KIND.KEYWORD,
    isRange: false,
    read: ({ contrast }) => contrast
  },
  "prefers-reduced-transparency": {
    kind: KIND.KEYWORD,
    isRange: false,
    read: ({ isReducedTransparency }) => (isReducedTransparency ? "reduce" : "no-preference")
  },
  "forced-colors": {
    kind: KIND.KEYWORD,
    isRange: false,
    read: ({ isForcedColors }) => (isForcedColors ? "active" : "none")
  },
  hover: {
    kind: KIND.KEYWORD,
    isRange: false,
    read: ({ hover }) => hover
  },
  "any-hover": {
    kind: KIND.KEYWORD,
    isRange: false,
    read: ({ anyHover }) => anyHover
  },
  pointer: {
    kind: KIND.KEYWORD,
    isRange: false,
    read: ({ pointer }) => pointer
  },
  "any-pointer": {
    kind: KIND.KEYWORD,
    isRange: false,
    read: ({ anyPointer }) => anyPointer
  },
  scripting: {
    kind: KIND.KEYWORD,
    isRange: false,
    read: ({ scripting }) => scripting
  },
  update: {
    kind: KIND.KEYWORD,
    isRange: false,
    read: ({ update }) => update
  },
  "display-mode": {
    kind: KIND.KEYWORD,
    isRange: false,
    read: ({ displayMode }) => displayMode
  }
};
const SUPPORTED_FEATURES = Object.keys(FEATURES).join(", ");

// A written value as the number the feature compares: px, a ratio, a resolution in dppx, or a plain number.
function numberOf({ kind, text }: { kind: Kind; text: string }) {
  const value = text.trim().toLowerCase();
  if (kind === KIND.LENGTH) {
    return parseLength(value);
  }

  if (kind === KIND.RATIO) {
    const [top = 0, bottom = 1] = value.split("/").map(part => Number(part.trim()));
    const ratio = top / bottom;
    return Number.isNaN(ratio) ? null : ratio;
  }

  if (kind === KIND.RESOLUTION) {
    const match = /^(\d*\.?\d+)(dppx|x|dpi|dpcm)$/u.exec(value);
    const factors: Readonly<Record<string, number>> = {
      dppx: 1,
      x: 1,
      dpi: 1 / DPI,
      dpcm: 1 / DPCM
    };
    return match ? Number(match[1]) * (factors[match[2] ?? ""] ?? 1) : null;
  }

  const number = Number(value);
  return value === "" || Number.isNaN(number) ? null : number;
}

function compare({ left, operator, right }: { left: number; operator: string; right: number }) {
  const comparisons: Readonly<Record<string, boolean>> = {
    "<=": left <= right,
    ">=": left >= right,
    "<": left < right,
    ">": left > right,
    "=": left === right
  };
  return comparisons[operator] ?? false;
}

// A feature the IDE could not answer on this platform matches nothing, and the first query on it says so.
function answered({ name, test }: { name: string; test: Test }): Test {
  const lower = name.toLowerCase();
  return environment => {
    if (environment.unknown.has(lower)) {
      warnUnknownFeature(lower);
      return false;
    }

    return test(environment);
  };
}

function featureNamed(name: string) {
  return FEATURES[name.toLowerCase()];
}

function unknownFeature(name: string) {
  return fail(`the media feature "${name}" is not supported (supported: ${SUPPORTED_FEATURES})`);
}

// `(width)`, `(hover: hover)`, `(min-width: 600px)`: a name, with a value to compare.
function colonTest(text: string): Result<Test> {
  const match = COLON_FEATURE.exec(text);
  if (!match) {
    return fail(`"(${text})" is not a media feature`);
  }

  const [, prefix = "", name = "", value] = match;
  const feature = featureNamed(name);
  if (!feature) {
    return unknownFeature(name);
  }

  const isRangePrefix = prefix !== "";
  if (isRangePrefix && !feature.isRange) {
    return fail(`"${prefix}${name}" is not a range: write "(${name}: value)"`);
  }

  if (value === undefined) {
    return succeed(
      answered({
        name,
        test(environment) {
          const reading = feature.read(environment);
          return typeof reading === "number" ? reading !== 0 : reading !== "none";
        }
      })
    );
  }

  if (feature.kind === KIND.KEYWORD) {
    const wanted = value.trim().toLowerCase();
    return succeed(
      answered({
        name,
        test: environment => feature.read(environment) === wanted
      })
    );
  }

  const wanted = numberOf({
    kind: feature.kind,
    text: value
  });
  if (wanted === null) {
    return fail(`${prefix}${name} takes a ${feature.kind} such as ${EXAMPLES[feature.kind]}, not "${value}"`);
  }

  const operator = RANGE_PREFIX_OPERATORS[prefix] ?? "=";
  return succeed(
    answered({
      name,
      test(environment) {
        const reading = feature.read(environment);
        return (
          typeof reading === "number" &&
          compare({
            left: reading,
            operator,
            right: wanted
          })
        );
      }
    })
  );
}

const EXAMPLES: Readonly<Record<Kind, string>> = {
  length: "600px",
  ratio: "16/9",
  resolution: "2dppx",
  number: "8",
  keyword: "a keyword"
};

// `(600px < width)` and `(400px <= width <= 700px)`: the range notation, for every feature that is a range.
function rangeTest(text: string): Result<Test> {
  const parts = text.split(RANGE_OPERATOR);
  const operands = parts.filter((_part, index) => index % 2 === 0);
  const operators = parts.filter((_part, index) => index % 2 === 1);
  const features = operands.flatMap(operand => {
    const feature = featureNamed(operand.trim());
    return feature ? [feature] : [];
  });
  const [feature] = features;
  const isShape = (parts.length === 3 || parts.length === 5) && features.length === 1 && feature !== undefined;
  if (!isShape) {
    const name = operands.find(operand => /^[a-z-]+$/iu.test(operand.trim()) && !featureNamed(operand.trim()));
    return name === undefined
      ? fail(`"(${text})" compares one media feature with values`)
      : unknownFeature(name.trim());
  }

  if (!feature.isRange) {
    return fail(`"(${text})" compares a feature that is not a range`);
  }

  const literals = operands.map(operand =>
    featureNamed(operand.trim())
      ? null
      : numberOf({
          kind: feature.kind,
          text: operand
        })
  );
  const isMalformed = operands.some((operand, index) => !featureNamed(operand.trim()) && literals[index] === null);
  if (isMalformed) {
    return fail(`"(${text})" compares a ${feature.kind} such as ${EXAMPLES[feature.kind]}`);
  }

  const featureName = operands.find(operand => featureNamed(operand.trim()))?.trim() ?? "";
  return succeed(
    answered({
      name: featureName,
      test(environment) {
        const reading = feature.read(environment);
        const values = literals.map(literal => literal ?? Number(reading));
        return operators.every((operator, index) =>
          compare({
            left: values[index] ?? 0,
            operator,
            right: values[index + 1] ?? 0
          })
        );
      }
    })
  );
}

function featureTest(text: string) {
  return RANGE_OPERATOR.test(text) ? rangeTest(text) : colonTest(text);
}

function isCondition(inner: string) {
  const tokens = splitValue(inner);
  return (
    inner.startsWith("(") || tokens[0]?.toLowerCase() === "not" || tokens.some(token => /^(?:and|or)$/iu.test(token))
  );
}

// One operand: a media type, or a parenthesised feature or condition.
function operandTest(token: string): Result<Test> {
  const type = MEDIA_TYPES[token.toLowerCase()];
  if (type !== undefined) {
    return succeed(() => type);
  }

  const isGroup = token.startsWith("(") && token.endsWith(")");
  if (!isGroup) {
    return fail(`the media type "${token}" is not supported (supported: ${Object.keys(MEDIA_TYPES).join(", ")})`);
  }

  const inner = token.slice(1, -1).trim();
  return isCondition(inner) ? conditionTest(splitValue(inner)) : featureTest(inner);
}

// `[not] operand (and|or operand)*`; `and` and `or` do not mix without parentheses.
function conditionTest(tokens: readonly string[]): Result<Test> {
  const words = [...tokens];
  const isNegated = words[0]?.toLowerCase() === "not";
  if (isNegated || words[0]?.toLowerCase() === "only") {
    words.shift();
  }

  const operands: Test[] = [];
  const connectors = new Set<string>();
  for (const [index, word] of words.entries()) {
    if (index % 2 === 1) {
      connectors.add(word.toLowerCase());
      continue;
    }

    const test = operandTest(word);
    if (test.error !== undefined) {
      return test;
    }

    operands.push(test.value);
  }

  const isBroken =
    operands.length === 0 || words.length % 2 === 0 || [...connectors].some(word => word !== "and" && word !== "or");
  if (isBroken) {
    return fail(`"${tokens.join(" ")}" is not a media query`);
  }

  if (connectors.size > 1) {
    return fail(`"${tokens.join(" ")}" mixes "and" and "or": put one of them in parentheses`);
  }

  const isOr = connectors.has("or");
  return succeed((environment: MediaEnvironment) => {
    const results = operands.map(operand => operand(environment));
    const isMatching = isOr ? results.some(Boolean) : results.every(Boolean);
    return isMatching !== isNegated;
  });
}

/**
 * Parses what follows `@media`, or the text of `matchMedia()`.
 *
 * @param text - `(min-width: 600px) and (prefers-color-scheme: dark), (hover: none)`.
 * @returns A function that tells whether the query matches an environment, or the reason it is not supported.
 */
export function parseMediaQuery(text: string): Result<MediaQuery> {
  const queries: Test[] = [];
  for (const part of splitList(text)) {
    const parsed = conditionTest(splitValue(part));
    if (parsed.error !== undefined) {
      return parsed;
    }

    queries.push(parsed.value);
  }

  return succeed((environment: MediaEnvironment) => queries.some(query => query(environment)));
}

/** A parsed `@container` condition: the container it asks (the nearest, or the nearest with a name) and the test. */
export interface ContainerQuery {
  readonly name: string | null;
  readonly test: MediaQuery;
}

const CONTAINER_NAME = /^(?!(?:not|and|or|only)\b)([a-z_-][\w-]*)\s+(.*)$/isu;
const LOGICAL_FEATURES: Readonly<Record<string, string>> = {
  "inline-size": "width",
  "block-size": "height"
};

/**
 * Parses what follows `@container`: an optional container name and a size condition, written as a media
 * query's (`(width > 400px)`, `(min-width: 400px) and (orientation: landscape)`), with `inline-size` and
 * `block-size` for `width` and `height`.
 *
 * @param text - `sidebar (inline-size > 300px)`.
 * @returns The query, or the reason it is not supported.
 */
export function parseContainerQuery(text: string): Result<ContainerQuery> {
  const trimmed = text.trim();
  if (/\bstyle\(/iu.test(trimmed)) {
    return fail("a style() container query is not supported (a container query asks the size of a container)");
  }

  const named = CONTAINER_NAME.exec(trimmed);
  const name = named?.[1] ?? null;
  const condition = (named?.[2] ?? trimmed).replaceAll(
    /\b(inline-size|block-size)\b/giu,
    feature => LOGICAL_FEATURES[feature.toLowerCase()] ?? feature
  );
  const parsed = parseMediaQuery(condition);
  return parsed.error === undefined
    ? succeed({
        name,
        test: parsed.value
      })
    : parsed;
}
