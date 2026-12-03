import { z } from "zod";

import { animation, animationLonghand, transition } from "./motion.ts";
import { fail, succeed } from "./result.ts";
import type { Result } from "./result.ts";
import { evaluateValue, parseColor, parseLength, splitValue } from "./value.ts";
import { EngineKey, WireKey } from "./wire-keys.ts";

// The CSS properties the host can lay out and paint, and the one place that says so: `translate` turns a value
// into the keys of the `style` attribute the host reads (`WireKey`, mirrored by `ui/style/StyleKey.kt`), the
// stylesheet check names what is missing here, and the README table is written from `describeProperties`.

export { EngineKey, WireKey } from "./wire-keys.ts";

const ENGINE_KEYS: ReadonlySet<string> = new Set(Object.values(EngineKey));

/** One value of the `style` attribute; `parts` holds one object of keys for each part of the component. */
export type WireValue = string | number | string[] | null | { [part: string]: WireStyle };

/** What a stylesheet says about one element, as the host reads it. */
export type WireStyle = Record<string, WireValue>;

/** One supported property. */
interface PropertyDefinition {
  /** What the value may be, for the README. */
  readonly accepts: string;

  /** What the host does with it, for the README. */
  readonly effect: string;
  readonly isInherited?: boolean;

  /** The tags that read it; a rule that names another tag gets a warning, and the value is not sent. */
  readonly appliesTo?: readonly string[];

  /** The keys it writes, which decide what a child inherits. */
  readonly keys: readonly string[];
  translate(value: string): Result<WireStyle>;
}

const SIDES = ["Top", "Right", "Bottom", "Left"] as const;
const MAX_BOX_VALUES = 4;
const MAX_GAP_VALUES = 2;
const BOLD_FROM = 600;
const NORMAL_WEIGHT = 400;
const BOLD_WEIGHT = 700;
const GRID_TRACK = /^(\d*\.?\d+)fr$/u;
const REPEAT = /^repeat\(\s*(\d+)\s*,\s*([^)]+?)\s*\)$/u;

const displaySchema = z.enum(["block", "flex", "grid", "none"]);
const directionSchema = z.enum(["row", "column"]);
const alignSchema = z.enum(["start", "center", "end", "stretch"]);
const justifySchema = z.enum(["start", "center", "end"]);
const fontStyleSchema = z.enum(["normal", "italic"]);
const AUTO = "auto";
const INHERIT = "inherit";
const cursorSchema = z.enum([
  AUTO,
  "default",
  "pointer",
  "text",
  "wait",
  "progress",
  "not-allowed",
  "crosshair",
  "move",
  "grab",
  "grabbing"
]);

const ALIGNMENT_ALIASES: Readonly<Record<string, string>> = {
  "flex-start": "start",
  "flex-end": "end",
  normal: "start"
};

function pixels({
  key,
  value,
  isNegativeAllowed = false
}: {
  key: string;
  value: string;
  isNegativeAllowed?: boolean;
}) {
  const length = parseLength(value);
  const isInvalid = length === null || (length < 0 && !isNegativeAllowed);
  if (isInvalid) {
    return fail(`"${value}" is not a length in px (a size is "0" or a number of px)`);
  }

  return succeed({ [key]: length });
}

function keyword({
  schema,
  key,
  value,
  aliases = {}
}: {
  schema: z.ZodType<string>;
  key: string;
  value: string;
  aliases?: Readonly<Record<string, string>>;
}) {
  const lower = value.trim().toLowerCase();
  const parsed = schema.safeParse(aliases[lower] ?? lower);
  if (!parsed.success) {
    return fail(`"${value}" is not supported (supported: ${describeKeywords(schema)})`);
  }

  return succeed({ [key]: parsed.data });
}

function describeKeywords(schema: z.ZodType<string>) {
  return schema instanceof z.ZodEnum ? Object.values(schema.enum).join(", ") : "";
}

function box({ prefix, value }: { prefix: "padding" | "margin"; value: string }) {
  const parts = splitValue(value);
  const isCountValid = parts.length >= 1 && parts.length <= MAX_BOX_VALUES;
  const lengths = parts.flatMap(part => parseLength(part) ?? []);
  const isInvalid = !isCountValid || lengths.length !== parts.length;
  if (isInvalid) {
    return fail(`"${value}" is not one to four lengths in px`);
  }

  const [top = 0, right = top, bottom = top, left = right] = lengths;
  const sides = [top, right, bottom, left];
  return succeed(Object.fromEntries(SIDES.map((side, index) => [`${prefix}${side}`, sides[index] ?? 0])));
}

function side({ prefix, name }: { prefix: "padding" | "margin"; name: (typeof SIDES)[number] }) {
  const key = `${prefix}${name}`;
  return {
    accepts: "px",
    effect: `${prefix} on one side`,
    keys: [key],
    translate: (value: string) =>
      pixels({
        key,
        value
      })
  };
}

// `padding-inline` and `padding-block`: one or two lengths for the two sides of an axis (the IDE reads left to
// right, so the inline axis is left and right, and the block axis top and bottom).
function pair({ prefix, names }: { prefix: "padding" | "margin"; names: readonly [string, string] }) {
  const keys = names.map(name => `${prefix}${name}`);
  return {
    accepts: "px (one or two)",
    effect: `${prefix} on both sides of an axis`,
    keys,
    translate(value: string) {
      const parts = splitValue(value);
      const lengths = parts.flatMap(part => parseLength(part) ?? []);
      const isValid = parts.length >= 1 && parts.length <= MAX_GAP_VALUES && lengths.length === parts.length;
      if (!isValid) {
        return fail(`"${value}" is not one or two lengths in px`);
      }

      const [start = 0, end = start] = lengths;
      return succeed({
        [keys[0] ?? ""]: start,
        [keys[1] ?? ""]: end
      });
    }
  };
}

function gap(value: string) {
  const parts = splitValue(value);
  const lengths = parts.flatMap(part => parseLength(part) ?? []);
  const isValid = parts.length >= 1 && parts.length <= MAX_GAP_VALUES && lengths.length === parts.length;
  if (!isValid) {
    return fail(`"${value}" is not one or two lengths in px`);
  }

  const [row = 0, column = row] = lengths;
  return succeed({
    [WireKey.ROW_GAP]: row,
    [WireKey.COLUMN_GAP]: column
  });
}

function flexGrow(value: string) {
  const [grow = "", ...rest] = splitValue(value);
  const lower = value.trim().toLowerCase();
  if (lower === "none") {
    return succeed({ [WireKey.FLEX_GROW]: 0 });
  }

  if (lower === AUTO) {
    return succeed({ [WireKey.FLEX_GROW]: 1 });
  }

  const isBasisZero = rest.every(
    part => part === AUTO || parseLength(part) === 0 || part === "0%" || /^\d+$/u.test(part)
  );
  const number = Number(grow);
  if (grow === "" || Number.isNaN(number) || number < 0 || !isBasisZero) {
    return fail(
      `"${value}" is not supported (supported: a number, "none", "auto", or "<grow> <shrink> <basis>" with a basis of 0 or auto)`
    );
  }

  return succeed({ [WireKey.FLEX_GROW]: number });
}

function gridColumns(value: string) {
  const tracks: string[] = [];
  for (const part of splitValue(value)) {
    const repeat = REPEAT.exec(part);
    const count = repeat ? Number(repeat[1]) : 1;
    const track = repeat ? (repeat[2] ?? "") : part;
    const isTrack = track === AUTO || GRID_TRACK.test(track);
    const isInvalid = !isTrack || count < 1;
    if (isInvalid) {
      return fail(`"${part}" is not supported (supported: "<n>fr", "auto" and "repeat(<count>, <n>fr|auto)")`);
    }

    tracks.push(...Array.from({ length: count }, () => track));
  }

  const isEmpty = tracks.length === 0;
  return isEmpty ? fail("no column was given") : succeed({ [WireKey.GRID_COLUMNS]: tracks });
}

const PERCENT = /^(\d*\.?\d+)%$/u;

// A size in px or auto; a width may also be a share of the container's width, which the host resolves when it
// lays the box out (so a component never measures its own width).
function size({ key, percentKey }: { key: string; percentKey?: string }) {
  return {
    accepts: percentKey === undefined ? "px, auto" : "px, %, auto",
    effect: "the preferred, minimum or maximum size",
    keys: percentKey === undefined ? [key] : [key, percentKey],
    translate(value: string) {
      const lower = value.trim().toLowerCase();
      const share = PERCENT.exec(lower)?.[1];
      if (percentKey !== undefined && share !== undefined) {
        return succeed({
          [key]: null,
          [percentKey]: Number(share)
        });
      }

      const ownKeys = percentKey === undefined ? {} : { [percentKey]: null };
      if (lower === AUTO) {
        return succeed({
          [key]: null,
          ...ownKeys
        });
      }

      const parsed = pixels({
        key,
        value
      });
      return parsed.error === undefined
        ? succeed({
            ...parsed.value,
            ...ownKeys
          })
        : parsed;
    }
  };
}

function color(key: string) {
  return (value: string) => {
    const parsed = parseColor(value);
    return parsed === null
      ? fail(`"${value}" is not a color (supported: #rgb, #rrggbb, #rrggbbaa, rgb(), rgba(), and a few names)`)
      : succeed({ [key]: parsed });
  };
}

function fontWeight(value: string) {
  const lower = value.trim().toLowerCase();
  const named: Readonly<Record<string, number>> = {
    normal: NORMAL_WEIGHT,
    bold: BOLD_WEIGHT
  };
  const weight = named[lower] ?? Number(lower);
  if (Number.isNaN(weight) || weight < 1) {
    return fail(`"${value}" is not a weight (supported: normal, bold and a number; ${BOLD_FROM} and up is bold)`);
  }

  return succeed({ [WireKey.FONT_WEIGHT]: weight });
}

/** The generic families of CSS, as Java names the logical fonts the platform maps to the IDE's own. */
const GENERIC_FAMILIES: Readonly<Record<string, string>> = {
  monospace: "Monospaced",
  "sans-serif": "SansSerif",
  serif: "Serif"
};

function fontFamily(value: string) {
  const families = value.split(",").map(family => family.trim().replaceAll(/^["']|["']$/gu, ""));
  const first = families[0] ?? "";
  return succeed({ [WireKey.FONT_FAMILY]: GENERIC_FAMILIES[first.toLowerCase()] ?? first });
}

const TEXT_INPUTS = ["text-field", "password-field", "number-field", "text-area"];
const BORDERED = ["panel", "button", "progress-bar", ...TEXT_INPUTS];
const SCROLLING = ["scroll-pane", "list", "text-area"];
const scrollbarWidthSchema = z.enum(["auto", "thin", "none"]);
const decorationSchema = z.enum(["none", "underline"]);
const ANIMATION_KEYS = [
  EngineKey.ANIMATION_NAME,
  WireKey.ANIMATION_DURATION,
  WireKey.ANIMATION_DELAY,
  WireKey.ANIMATION_EASING,
  WireKey.ANIMATION_ITERATIONS,
  WireKey.ANIMATION_DIRECTION,
  WireKey.ANIMATION_FILL
];

// One `animation-*` longhand; `part` names what it sets, for the table.
function animationProperty({ part, key, accepts }: { part: string; key: string; accepts: string }) {
  return {
    accepts,
    effect: `the ${part} of the animation`,
    keys: [key],
    translate: (value: string) =>
      animationLonghand({
        key,
        value
      })
  };
}

const BORDER_STYLES = ["solid", "none"];
const BORDER_PARTS = 3;

// `1px solid #888`, in any order; `none` or `0` takes the outline away.
function border(value: string) {
  const parts = splitValue(value);
  if (parts.length === 0 || parts.length > BORDER_PARTS) {
    return fail(`"${value}" is not "<width> <style> <color>" (the style is solid or none)`);
  }

  const wire: WireStyle = {};
  for (const part of parts) {
    const lower = part.toLowerCase();
    const width = parseLength(lower);
    const parsedColor = parseColor(lower);
    if (BORDER_STYLES.includes(lower)) {
      wire[WireKey.BORDER_WIDTH] = lower === "none" ? 0 : (wire[WireKey.BORDER_WIDTH] ?? 1);
    } else if (width !== null) {
      wire[WireKey.BORDER_WIDTH] = wire[WireKey.BORDER_WIDTH] === 0 ? 0 : width;
    } else if (parsedColor !== null) {
      wire[WireKey.BORDER_COLOR] = parsedColor;
    } else {
      return fail(`"${part}" is not a width in px, solid, none or a color`);
    }
  }

  return succeed(wire);
}

function scrollbarColor(value: string) {
  const parts = splitValue(value);
  if (parts.length === 1 && parts[0]?.toLowerCase() === AUTO) {
    return succeed({
      [WireKey.SCROLLBAR_THUMB]: null,
      [WireKey.SCROLLBAR_TRACK]: null
    });
  }

  const colors = parts.flatMap(part => parseColor(part) ?? []);
  if (parts.length !== 2 || colors.length !== 2) {
    return fail(`"${value}" is not "auto" or "<thumb color> <track color>"`);
  }

  return succeed({
    [WireKey.SCROLLBAR_THUMB]: colors[0] ?? null,
    [WireKey.SCROLLBAR_TRACK]: colors[1] ?? null
  });
}

function textDecoration(value: string) {
  const [line = ""] = splitValue(value);
  return keyword({
    schema: decorationSchema,
    key: WireKey.TEXT_DECORATION,
    value: line
  });
}

// `auto` is sent as it is: the host answers it with the cursor its own kind of component has. `inherit` writes
// nothing, so the value the element inherited stays.
function cursor(value: string) {
  if (value.trim().toLowerCase() === INHERIT) {
    return succeed({});
  }

  return keyword({
    schema: cursorSchema,
    key: WireKey.CURSOR,
    value
  });
}

/** Every property a stylesheet may set, by its CSS name. */
const PROPERTIES = {
  display: {
    accepts: "block, flex, grid, none",
    effect: "block stacks children, flex lays them in a row or column, grid in columns, none hides",
    keys: [WireKey.DISPLAY],
    translate: value =>
      keyword({
        schema: displaySchema,
        key: WireKey.DISPLAY,
        value
      })
  },
  "flex-direction": {
    accepts: "row, column",
    effect: "the direction of a flex panel",
    keys: [WireKey.FLEX_DIRECTION],
    translate: value =>
      keyword({
        schema: directionSchema,
        key: WireKey.FLEX_DIRECTION,
        value
      })
  },
  "flex-grow": {
    accepts: "number",
    effect: "the share of the spare space the child takes",
    keys: [WireKey.FLEX_GROW],
    translate: value => flexGrow(value)
  },
  flex: {
    accepts: "number, none, auto",
    effect: "the grow of the shorthand",
    keys: [WireKey.FLEX_GROW],
    translate: flexGrow
  },
  gap: {
    accepts: "px (one or two)",
    effect: "the space between children",
    keys: [WireKey.ROW_GAP, WireKey.COLUMN_GAP],
    translate: gap
  },
  "row-gap": {
    accepts: "px",
    effect: "the space between rows",
    keys: [WireKey.ROW_GAP],
    translate: value =>
      pixels({
        key: WireKey.ROW_GAP,
        value
      })
  },
  "column-gap": {
    accepts: "px",
    effect: "the space between columns",
    keys: [WireKey.COLUMN_GAP],
    translate: value =>
      pixels({
        key: WireKey.COLUMN_GAP,
        value
      })
  },
  "grid-template-columns": {
    accepts: "fr, auto, repeat()",
    effect: "the columns of a grid, by their share of the width",
    keys: [WireKey.GRID_COLUMNS],
    translate: gridColumns
  },
  "align-items": {
    accepts: "start, center, end, stretch",
    effect: "where children sit across a flex panel",
    keys: [WireKey.ALIGN_ITEMS],
    translate: value =>
      keyword({
        schema: alignSchema,
        key: WireKey.ALIGN_ITEMS,
        value,
        aliases: ALIGNMENT_ALIASES
      })
  },
  "align-self": {
    accepts: "auto, start, center, end, stretch",
    effect: "where this child sits across its parent's flex direction, instead of the parent's `align-items`",
    keys: [WireKey.ALIGN_SELF],
    translate: value =>
      value.trim().toLowerCase() === AUTO
        ? succeed({ [WireKey.ALIGN_SELF]: null })
        : keyword({
            schema: alignSchema,
            key: WireKey.ALIGN_SELF,
            value,
            aliases: ALIGNMENT_ALIASES
          })
  },
  "justify-content": {
    accepts: "start, center, end",
    effect: "where children pack along a flex panel with no growing child",
    keys: [WireKey.JUSTIFY_CONTENT],
    translate: value =>
      keyword({
        schema: justifySchema,
        key: WireKey.JUSTIFY_CONTENT,
        value,
        aliases: ALIGNMENT_ALIASES
      })
  },
  padding: {
    accepts: "px (one to four)",
    effect: "the empty border inside a panel",
    keys: SIDES.map(name => `padding${name}`),
    translate: value =>
      box({
        prefix: "padding",
        value
      })
  },
  "padding-top": side({
    prefix: "padding",
    name: "Top"
  }),
  "padding-right": side({
    prefix: "padding",
    name: "Right"
  }),
  "padding-bottom": side({
    prefix: "padding",
    name: "Bottom"
  }),
  "padding-left": side({
    prefix: "padding",
    name: "Left"
  }),
  margin: {
    accepts: "px (one to four)",
    effect: "the space around a child inside its panel",
    keys: SIDES.map(name => `margin${name}`),
    translate: value =>
      box({
        prefix: "margin",
        value
      })
  },
  "margin-top": side({
    prefix: "margin",
    name: "Top"
  }),
  "margin-right": side({
    prefix: "margin",
    name: "Right"
  }),
  "margin-bottom": side({
    prefix: "margin",
    name: "Bottom"
  }),
  "margin-left": side({
    prefix: "margin",
    name: "Left"
  }),
  "padding-inline": pair({
    prefix: "padding",
    names: ["Left", "Right"]
  }),
  "padding-block": pair({
    prefix: "padding",
    names: ["Top", "Bottom"]
  }),
  "padding-inline-start": side({
    prefix: "padding",
    name: "Left"
  }),
  "padding-inline-end": side({
    prefix: "padding",
    name: "Right"
  }),
  "padding-block-start": side({
    prefix: "padding",
    name: "Top"
  }),
  "padding-block-end": side({
    prefix: "padding",
    name: "Bottom"
  }),
  "margin-inline": pair({
    prefix: "margin",
    names: ["Left", "Right"]
  }),
  "margin-block": pair({
    prefix: "margin",
    names: ["Top", "Bottom"]
  }),
  "margin-inline-start": side({
    prefix: "margin",
    name: "Left"
  }),
  "margin-inline-end": side({
    prefix: "margin",
    name: "Right"
  }),
  "margin-block-start": side({
    prefix: "margin",
    name: "Top"
  }),
  "margin-block-end": side({
    prefix: "margin",
    name: "Bottom"
  }),
  "inline-size": size({
    key: WireKey.WIDTH,
    percentKey: WireKey.WIDTH_PERCENT
  }),
  "block-size": size({ key: WireKey.HEIGHT }),
  "min-inline-size": size({
    key: WireKey.MIN_WIDTH,
    percentKey: WireKey.MIN_WIDTH_PERCENT
  }),
  "min-block-size": size({ key: WireKey.MIN_HEIGHT }),
  "max-inline-size": size({
    key: WireKey.MAX_WIDTH,
    percentKey: WireKey.MAX_WIDTH_PERCENT
  }),
  "max-block-size": size({ key: WireKey.MAX_HEIGHT }),
  width: size({
    key: WireKey.WIDTH,
    percentKey: WireKey.WIDTH_PERCENT
  }),
  height: size({ key: WireKey.HEIGHT }),
  "min-width": size({
    key: WireKey.MIN_WIDTH,
    percentKey: WireKey.MIN_WIDTH_PERCENT
  }),
  "min-height": size({ key: WireKey.MIN_HEIGHT }),
  "max-width": size({
    key: WireKey.MAX_WIDTH,
    percentKey: WireKey.MAX_WIDTH_PERCENT
  }),
  "max-height": size({ key: WireKey.MAX_HEIGHT }),
  color: {
    accepts: "color",
    effect: "the text color",
    isInherited: true,
    keys: [WireKey.COLOR],
    translate: color(WireKey.COLOR)
  },
  "background-color": {
    accepts: "color",
    effect: "the background, painted opaque",
    keys: [WireKey.BACKGROUND_COLOR],
    translate: color(WireKey.BACKGROUND_COLOR)
  },
  "font-weight": {
    accepts: "normal, bold, number",
    effect: "bold from 600",
    isInherited: true,
    keys: [WireKey.FONT_WEIGHT],
    translate: fontWeight
  },
  "font-size": {
    accepts: "px",
    effect: "the text size",
    isInherited: true,
    keys: [WireKey.FONT_SIZE],
    translate: value =>
      pixels({
        key: WireKey.FONT_SIZE,
        value
      })
  },
  "font-style": {
    accepts: "normal, italic",
    effect: "italic text",
    isInherited: true,
    keys: [WireKey.FONT_STYLE],
    translate: value =>
      keyword({
        schema: fontStyleSchema,
        key: WireKey.FONT_STYLE,
        value
      })
  },
  "font-family": {
    accepts: "a family name",
    effect: "the first family listed",
    isInherited: true,
    keys: [WireKey.FONT_FAMILY],
    translate: fontFamily
  },
  border: {
    accepts: "px, solid, none, color",
    effect: "the width and color of the outline, as `1px solid #888`",
    appliesTo: BORDERED,
    keys: [WireKey.BORDER_WIDTH, WireKey.BORDER_COLOR],
    translate: border
  },
  "border-width": {
    accepts: "px",
    effect: "the outline's width",
    appliesTo: BORDERED,
    keys: [WireKey.BORDER_WIDTH],
    translate: value =>
      pixels({
        key: WireKey.BORDER_WIDTH,
        value
      })
  },
  "border-color": {
    accepts: "color",
    effect: "the outline's color, the line of a separator",
    appliesTo: [...BORDERED, "separator"],
    keys: [WireKey.BORDER_COLOR],
    translate: color(WireKey.BORDER_COLOR)
  },
  "border-radius": {
    accepts: "px",
    effect: "the corner radius of the outline and the background",
    appliesTo: BORDERED,
    keys: [WireKey.BORDER_RADIUS],
    translate: value =>
      pixels({
        key: WireKey.BORDER_RADIUS,
        value
      })
  },
  "accent-color": {
    accepts: "color",
    effect: "the fill of a progress bar, the mark of a check box, the selected row of a combo box",
    appliesTo: ["progress-bar", "check-box", "combo-box"],
    keys: [WireKey.ACCENT_COLOR],
    translate: color(WireKey.ACCENT_COLOR)
  },
  "caret-color": {
    accepts: "color",
    effect: "the text cursor of a text field",
    appliesTo: TEXT_INPUTS,
    keys: [WireKey.CARET_COLOR],
    translate: color(WireKey.CARET_COLOR)
  },
  "scrollbar-color": {
    accepts: "auto, color",
    effect: "the thumb and the track of the scroll bars, as `<thumb> <track>`",
    appliesTo: SCROLLING,
    keys: [WireKey.SCROLLBAR_THUMB, WireKey.SCROLLBAR_TRACK],
    translate: scrollbarColor
  },
  "scrollbar-width": {
    accepts: "auto, thin, none",
    effect: "thin makes the scroll bars narrow, none hides them",
    appliesTo: SCROLLING,
    keys: [WireKey.SCROLLBAR_WIDTH],
    translate: value =>
      keyword({
        schema: scrollbarWidthSchema,
        key: WireKey.SCROLLBAR_WIDTH,
        value
      })
  },
  transition: {
    accepts: "<property> <time> [easing] [delay], ..., none",
    effect:
      "moves a change of a size, margin, padding, color or font size over the time, run by the host; a reveal opens and closes by its height",
    keys: [WireKey.TRANSITIONS],
    translate: transition
  },
  animation: {
    accepts: "<name> <time> [easing] [delay] [count] [direction] [fill]",
    effect: "runs the `@keyframes` rule of that name, run by the host",
    keys: ANIMATION_KEYS,
    translate: animation
  },
  "animation-name": animationProperty({
    part: "name",
    key: EngineKey.ANIMATION_NAME,
    accepts: "a `@keyframes` name, none"
  }),
  "animation-duration": animationProperty({
    part: "duration",
    key: WireKey.ANIMATION_DURATION,
    accepts: "time"
  }),
  "animation-delay": animationProperty({
    part: "delay",
    key: WireKey.ANIMATION_DELAY,
    accepts: "time"
  }),
  "animation-timing-function": animationProperty({
    part: "easing",
    key: WireKey.ANIMATION_EASING,
    accepts: "easing"
  }),
  "animation-iteration-count": animationProperty({
    part: "count",
    key: WireKey.ANIMATION_ITERATIONS,
    accepts: "number, infinite"
  }),
  "animation-direction": animationProperty({
    part: "direction",
    key: WireKey.ANIMATION_DIRECTION,
    accepts: "normal, reverse, alternate, alternate-reverse"
  }),
  "animation-fill-mode": animationProperty({
    part: "fill",
    key: WireKey.ANIMATION_FILL,
    accepts: "none, forwards, backwards, both"
  }),
  "container-type": {
    accepts: "normal, size, inline-size",
    effect: "makes the element a container that its descendants' `@container` rules measure",
    keys: [EngineKey.CONTAINER_TYPE],
    translate: containerType
  },
  "container-name": {
    accepts: "names, none",
    effect: "names the container, for `@container name (...)`",
    keys: [EngineKey.CONTAINER_NAME],
    translate: containerName
  },
  container: {
    accepts: "name / type",
    effect: "the name and the type of a container in one",
    keys: [EngineKey.CONTAINER_NAME, EngineKey.CONTAINER_TYPE],
    translate: container
  },
  "aspect-ratio": {
    accepts: "ratio, auto",
    effect: "sizes the other side from a width or a height in px (a box with neither is warned)",
    keys: [EngineKey.ASPECT_RATIO],
    translate: aspectRatio
  },
  "text-decoration": {
    accepts: "none, underline",
    effect: "an underline under a link or a label",
    appliesTo: ["link", "label"],
    keys: [WireKey.TEXT_DECORATION],
    translate: textDecoration
  },
  cursor: {
    accepts: "auto, default, pointer, text, wait, progress, not-allowed, crosshair, move, grab, grabbing, inherit",
    effect: "the mouse cursor over the component (auto is the cursor of its kind: an arrow, a hand over a link)",
    isInherited: true,
    keys: [WireKey.CURSOR],
    translate: cursor
  }
} as const satisfies Record<string, PropertyDefinition>;

const containerTypeSchema = z.enum(["normal", "size", "inline-size"]);
const CONTAINER_NAME_TOKEN = /^-?[_a-z][\w-]*$/iu;
const RATIO = /^(\d*\.?\d+)(?:\s*\/\s*(\d*\.?\d+))?$/u;
const CONTAINER_NAME_MAX = 4;

function containerType(value: string) {
  const lower = value.trim().toLowerCase();
  const parsed = containerTypeSchema.safeParse(lower);
  if (!parsed.success) {
    return fail(`"${value}" is not supported (supported: ${describeKeywords(containerTypeSchema)})`);
  }

  return succeed({ [EngineKey.CONTAINER_TYPE]: parsed.data === "normal" ? null : parsed.data });
}

function containerName(value: string) {
  const names = splitValue(value.trim().toLowerCase());
  const isNone = names.length === 1 && names[0] === "none";
  const isValid =
    names.length >= 1 && names.length <= CONTAINER_NAME_MAX && names.every(name => CONTAINER_NAME_TOKEN.test(name));
  if (!isValid) {
    return fail(`"${value}" is not one to ${CONTAINER_NAME_MAX} container names, or "none"`);
  }

  return succeed({ [EngineKey.CONTAINER_NAME]: isNone ? null : names.join(" ") });
}

// `sidebar / inline-size`: the name, then the type after a slash; a name alone is not a container.
function container(value: string) {
  const [name = "", type, ...rest] = value.split("/");
  const isShape = rest.length === 0;
  const named = containerName(name);
  const typed = containerType(type ?? "normal");
  if (!isShape || named.error !== undefined || typed.error !== undefined) {
    return fail(`"${value}" is not "<name> / <type>" (a name, then "size" or "inline-size")`);
  }

  return succeed({
    ...named.value,
    ...typed.value
  });
}

function aspectRatio(value: string) {
  const lower = value.trim().toLowerCase();
  const text = lower.startsWith(AUTO) ? lower.slice(AUTO.length).trim() : lower;
  if (text === "") {
    return succeed({ [EngineKey.ASPECT_RATIO]: null });
  }

  const match = RATIO.exec(text);
  const ratio = match ? Number(match[1]) / Number(match[2] ?? 1) : Number.NaN;
  const isValid = Number.isFinite(ratio) && ratio > 0;
  return isValid
    ? succeed({ [EngineKey.ASPECT_RATIO]: ratio })
    : fail(`"${value}" is not a ratio such as "16 / 9" or "1.5", or "auto"`);
}

// Properties that name an effect the layout cannot have, with the reason, so the warning says why and what to write.
const UNSUPPORTED_REASONS: Readonly<Record<string, string>> = Object.fromEntries(
  [
    "position",
    "inset",
    "inset-inline",
    "inset-inline-start",
    "inset-inline-end",
    "inset-block",
    "inset-block-start",
    "inset-block-end",
    "top",
    "right",
    "bottom",
    "left"
  ].map(name => [
    name,
    `the property "${name}" does nothing here: the layout has no positioned elements, so there is nothing to offset (use margin, padding or a flex panel)`
  ])
);

const definitions: ReadonlyMap<string, PropertyDefinition> = new Map(Object.entries(PROPERTIES));

/** The keys a child inherits from its parent: what the inherited properties write. */
export const INHERITED_KEYS: ReadonlySet<string> = new Set(
  Object.values<PropertyDefinition>(PROPERTIES).flatMap(definition => (definition.isInherited ? definition.keys : []))
);

/**
 * The definition of a property, when it is supported.
 *
 * @param property - A lower-case CSS name.
 * @returns The definition, or `undefined`.
 */
export function propertyOf(property: string) {
  return definitions.get(property);
}

/**
 * Whether a key is one the engine reads itself and never sends to the host.
 *
 * @param key - A key of a resolved style object.
 * @returns `true` for an `EngineKey`.
 */
export function isEngineKey(key: string) {
  return ENGINE_KEYS.has(key);
}

/**
 * Why a property that is not supported does nothing.
 *
 * @param property - A lower-case CSS name that has no definition.
 * @returns The reason, which says what to write instead for the properties the layout cannot honour.
 */
export function unsupportedReason(property: string) {
  return (
    UNSUPPORTED_REASONS[property] ??
    `the property "${property}" is not supported (the README lists the supported properties)`
  );
}

/**
 * The reason a declaration does nothing, for the warning that names it.
 *
 * @param options - The property and its value.
 * @returns The reason, or `null` when the host understands it.
 */
export function explainDeclaration({ property, value }: { property: string; value: string }) {
  const isCustom = property.startsWith("--");
  if (isCustom) {
    return null;
  }

  const definition = propertyOf(property);
  if (!definition) {
    return unsupportedReason(property);
  }

  const isDynamic = value.includes("var(");
  return isDynamic
    ? null
    : (definition.translate(
        evaluateValue({
          value,
          isDark: false
        })
      ).error ?? null);
}

/**
 * Every supported property with what it accepts, what it does, the tags that read it and the style keys it writes.
 *
 * @returns One row per property, in the order the registry lists them; `appliesTo` is `undefined` for every tag.
 */
export function listProperties() {
  return Object.entries<PropertyDefinition>(PROPERTIES).map(([name, { accepts, effect, appliesTo, keys }]) => ({
    name,
    accepts,
    effect,
    appliesTo,
    keys
  }));
}

/**
 * The README's table of supported properties, from the same definitions the translator runs; properties that
 * accept and do the same (the four sides of a padding) share a row.
 *
 * @returns Markdown table lines.
 */
export function describeProperties() {
  const rows = new Map<string, string[]>();
  for (const [name, { accepts, effect }] of Object.entries<PropertyDefinition>(PROPERTIES)) {
    const key = `${accepts}|${effect}`;
    rows.set(key, [...(rows.get(key) ?? []), `\`${name}\``]);
  }

  const lines = [...rows].map(([key, names]) => {
    const [accepts, effect] = key.split("|");
    return `| ${names.join(", ")} | ${accepts} | ${effect} |`;
  });
  return ["| Property | Value | Effect |", "| --- | --- | --- |", ...lines].join("\n");
}
