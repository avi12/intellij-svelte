import {
  BEHAVIORS,
  DIRECTIONS,
  FILL_MODES,
  ITERATIONS,
  PLAY_STATES,
  TRANSITION_TARGETS
} from "#src/css/previews/drawings/animation.js";
import { BLENDS } from "#src/css/previews/drawings/blend.js";
import { CORNER_SHAPES } from "#src/css/previews/drawings/boxes/corner-shape.js";
import { FIELD_SIZINGS, TEXT_BOX_TRIMS } from "#src/css/previews/drawings/boxes/fields.js";
import { FLEX_WRAPS } from "#src/css/previews/drawings/boxes/flex-wrap.js";
import { POSITION_AREAS } from "#src/css/previews/drawings/boxes/position-area.js";
import { CURSORS } from "#src/css/previews/drawings/cursors.js";
import { DISPLAYS } from "#src/css/previews/drawings/display.js";
import { EASINGS } from "#src/css/previews/drawings/easing.js";
import { BACKGROUND_SIZES, OBJECT_FITS, POSITION_KEYWORDS } from "#src/css/previews/drawings/fit.js";
import { CLEARS, FLOATS } from "#src/css/previews/drawings/float.js";
import {
  ALIGNMENTS,
  FLEX_DIRECTIONS,
  JUSTIFICATIONS,
  OVERFLOWS,
  POSITIONS,
  REPEATS,
  TEXT_ALIGNS,
  TEXT_OVERFLOWS,
  VISIBILITIES
} from "#src/css/previews/drawings/layout.js";
import {
  BORDERS,
  DECORATION_LINES,
  DECORATION_STYLES,
  DECORATION_THICKNESSES,
  LINE_STYLES,
  LINE_WIDTHS,
  LIST_POSITIONS,
  LIST_STYLES,
  LIST_TYPES,
  OUTLINE_STYLES,
  OUTLINES
} from "#src/css/previews/drawings/lines.js";
import type { Drawing } from "#src/css/previews/drawings/svg.js";
import {
  FONT_SIZES,
  FONT_STRETCHES,
  FONT_STYLES,
  FONT_WEIGHTS,
  TEXT_TRANSFORMS
} from "#src/css/previews/drawings/text.js";
import { drawingOf } from "#src/css/previews/drawings/vendor.js";
import {
  HYPHENS,
  OVERFLOW_WRAPS,
  TEXT_WRAP_MODES,
  TEXT_WRAP_STYLES,
  TEXT_WRAPS,
  WHITE_SPACE_COLLAPSES,
  WHITE_SPACE_TRIMS,
  WHITE_SPACES,
  WORD_BREAKS
} from "#src/css/previews/drawings/wrap.js";

const SIDES = [
  "",
  "-top",
  "-right",
  "-bottom",
  "-left",
  "-block",
  "-inline",
  "-block-start",
  "-block-end",
  "-inline-start",
  "-inline-end"
] as const;

/** The corners `corner-shape` is the shorthand of: one, two of a side, by place or by the direction text goes. */
const CORNERS = [
  "",
  "-top",
  "-right",
  "-bottom",
  "-left",
  "-top-left",
  "-top-right",
  "-bottom-left",
  "-bottom-right",
  "-block-start",
  "-block-end",
  "-inline-start",
  "-inline-end",
  "-start-start",
  "-start-end",
  "-end-start",
  "-end-end"
] as const;

/** The rules between columns, between rows, and both. */
const RULES = ["column-rule", "row-rule", "rule"] as const;

// `animation: none` names no animation; it is not the fill mode of the same word, which the later entry would otherwise give
const ANIMATIONS = new Map<string, Drawing>([
  ...EASINGS,
  ...DIRECTIONS,
  ...FILL_MODES,
  ...ITERATIONS,
  ...PLAY_STATES,
  ...TRANSITION_TARGETS.entries().filter(([keyword]) => keyword === "none")
]);
const TRANSITIONS = new Map<string, Drawing>([...EASINGS, ...BEHAVIORS, ...TRANSITION_TARGETS]);
const DECORATIONS = new Map<string, Drawing>([...DECORATION_LINES, ...DECORATION_STYLES, ...DECORATION_THICKNESSES]);
const FLEX_FLOWS = new Map<string, Drawing>([...FLEX_DIRECTIONS, ...FLEX_WRAPS]);

/** Each property whose keywords have a picture, with the picture of each keyword. */
export const PROPERTY_PREVIEWS: ReadonlyMap<string, ReadonlyMap<string, Drawing>> = new Map([
  ["cursor", CURSORS],
  ...SIDES.flatMap(
    side =>
      [
        [`border${side}-style`, LINE_STYLES],
        [`border${side}`, BORDERS],
        [`border${side}-width`, LINE_WIDTHS]
      ] as const
  ),
  ...RULES.flatMap(
    rule =>
      [
        [rule, BORDERS],
        [`${rule}-style`, LINE_STYLES],
        [`${rule}-width`, LINE_WIDTHS]
      ] as const
  ),
  ...CORNERS.map(corner => [`corner${corner}-shape`, CORNER_SHAPES] as const),
  ["outline", OUTLINES],
  ["outline-width", LINE_WIDTHS],
  ["text-decoration-thickness", DECORATION_THICKNESSES],
  ["outline-style", OUTLINE_STYLES],
  ["text-decoration-style", DECORATION_STYLES],
  ["text-decoration-line", DECORATION_LINES],
  ["text-decoration", DECORATIONS],
  ["list-style-type", LIST_TYPES],
  ["list-style", LIST_STYLES],
  ["list-style-position", LIST_POSITIONS],
  ["transition-timing-function", EASINGS],
  ["animation-timing-function", EASINGS],
  ["transition", TRANSITIONS],
  ["animation", ANIMATIONS],
  ["animation-direction", DIRECTIONS],
  ["animation-fill-mode", FILL_MODES],
  ["animation-iteration-count", ITERATIONS],
  ["animation-play-state", PLAY_STATES],
  ["transition-behavior", BEHAVIORS],
  ["mix-blend-mode", BLENDS],
  ["background-blend-mode", BLENDS],
  ["object-fit", OBJECT_FITS],
  ["background-size", BACKGROUND_SIZES],
  ["object-position", POSITION_KEYWORDS],
  ["background-position", POSITION_KEYWORDS],
  ["float", FLOATS],
  ["clear", CLEARS],
  ["white-space", WHITE_SPACES],
  ["white-space-collapse", WHITE_SPACE_COLLAPSES],
  ["white-space-trim", WHITE_SPACE_TRIMS],
  ["text-box-trim", TEXT_BOX_TRIMS],
  ["field-sizing", FIELD_SIZINGS],
  ["word-break", WORD_BREAKS],
  ["overflow-wrap", OVERFLOW_WRAPS],
  ["hyphens", HYPHENS],
  ["text-wrap", TEXT_WRAPS],
  ["text-wrap-mode", TEXT_WRAP_MODES],
  ["text-wrap-style", TEXT_WRAP_STYLES],
  ["font-stretch", FONT_STRETCHES],
  ["font-style", FONT_STYLES],
  ["font-weight", FONT_WEIGHTS],
  ["font-size", FONT_SIZES],
  ["text-transform", TEXT_TRANSFORMS],
  ["text-align", TEXT_ALIGNS],
  ["text-overflow", TEXT_OVERFLOWS],
  ["display", DISPLAYS],
  ["position", POSITIONS],
  ["overflow", OVERFLOWS],
  ["overflow-x", OVERFLOWS],
  ["overflow-y", OVERFLOWS],
  ["visibility", VISIBILITIES],
  ["position-area", POSITION_AREAS],
  ["flex-direction", FLEX_DIRECTIONS],
  ["flex-wrap", FLEX_WRAPS],
  ["flex-flow", FLEX_FLOWS],
  ["justify-content", JUSTIFICATIONS],
  ["align-items", ALIGNMENTS],
  ["align-self", ALIGNMENTS],
  ["background-repeat", REPEATS]
]);

/**
 * The picture of a keyword of a property: the one place a row's icon and every other picture of the keyword come from,
 * so they never disagree. A vendor-prefixed spelling (`-webkit-grab`) has the picture of its unprefixed twin.
 *
 * @example
 *   keywordDrawing({ property: "cursor", keyword: "-webkit-grabbing" }); // the drawing of "grabbing"
 * @param options.property - The property, lowercase.
 * @param options.keyword - The value, prefixed or not.
 * @returns The drawing, or undefined when the property or the keyword has none.
 */
export function keywordDrawing({ property, keyword }: { property: string; keyword: string }) {
  const drawings = PROPERTY_PREVIEWS.get(property);
  return drawings === undefined
    ? undefined
    : drawingOf({
        drawings,
        value: keyword
      });
}
