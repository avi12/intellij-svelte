import { CURSORS } from "#src/css/previews/drawings/cursors.js";
import { DISPLAYS } from "#src/css/previews/drawings/display.js";
import { EASINGS } from "#src/css/previews/drawings/easing.js";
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
  DECORATION_LINES,
  DECORATION_STYLES,
  DECORATION_THICKNESSES,
  LINE_STYLES,
  LINE_WIDTHS,
  LIST_POSITIONS,
  LIST_STYLES,
  LIST_TYPES,
  OUTLINE_STYLES,
  OUTLINES,
  BORDERS
} from "#src/css/previews/drawings/lines.js";
import type { Drawing } from "#src/css/previews/drawings/svg.js";
import { FONT_SIZES, FONT_STYLES, FONT_WEIGHTS, TEXT_TRANSFORMS } from "#src/css/previews/drawings/text.js";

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

const DECORATIONS = new Map<string, Drawing>([...DECORATION_LINES, ...DECORATION_STYLES]);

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
  ["transition", EASINGS],
  ["animation", EASINGS],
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
  ["flex-direction", FLEX_DIRECTIONS],
  ["justify-content", JUSTIFICATIONS],
  ["align-items", ALIGNMENTS],
  ["align-self", ALIGNMENTS],
  ["background-repeat", REPEATS]
]);
