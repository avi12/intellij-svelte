import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { gutterMarkSchema } from "#src/protocol/areas/editor/markers/gutter.js";
import { iconSchema } from "#src/protocol/areas/language/document/language-document.js";
import { nonNegativeSchema, nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/**
 * Marks on a file's text: the app sends `addHighlighters` and `removeHighlighters`; a click on their gutter icon
 * comes back as the gutter's `gutterClicked`.
 */
export const DecorationsMessageType = {
  ADD_HIGHLIGHTERS: "addHighlighters",
  REMOVE_HIGHLIGHTERS: "removeHighlighters"
} as const;

/**
 * How far up the editor's stack of marks a highlighter is painted, as the constants of `HighlighterLayer` of the
 * IntelliJ Platform name the layers; a higher one covers a lower one.
 */
export const HighlighterLayer = {
  CARET_ROW: "caretRow",
  SYNTAX: "syntax",
  ADDITIONAL_SYNTAX: "additionalSyntax",
  SELECTION: "selection",
  WARNING: "warning",
  ERROR: "error",
  LAST: "last"
} as const;

/** One of `HighlighterLayer`'s values. */
export type HighlighterLayer = (typeof HighlighterLayer)[keyof typeof HighlighterLayer];

/**
 * The kind of change a stripe in the gutter shows, as the editor's own change markers do: it takes the colour of
 * the theme's added, modified or deleted lines.
 *
 * @see https://plugins.jetbrains.com/docs/intellij/editor-components.html
 */
export const LineStatus = {
  /** Lines that are new. */
  ADDED: "added",
  /** Lines that changed. */
  MODIFIED: "modified",
  /** The place lines were removed from. */
  DELETED: "deleted"
} as const;

/** One of `LineStatus`'s values. */
export type LineStatus = (typeof LineStatus)[keyof typeof LineStatus];

/** The colour of the theme each `LineStatus` is painted in, as `gutterColor` names it. */
export const LINE_STATUS_COLORS = {
  [LineStatus.ADDED]: "ADDED_LINES_COLOR",
  [LineStatus.MODIFIED]: "MODIFIED_LINES_COLOR",
  [LineStatus.DELETED]: "DELETED_LINES_COLOR"
} as const satisfies Record<LineStatus, string>;

/** Whole lines, both ends included, counted from zero. */
const lineRangeSchema = z
  .object({
    startLine: nonNegativeSchema,
    endLine: nonNegativeSchema
  })
  .refine(({ startLine, endLine }) => startLine <= endLine, "a range ends at or after its start");

/** A stretch of text between two offsets, counted in UTF-16 code units. */
const offsetRangeSchema = z
  .object({
    start: nonNegativeSchema,
    end: nonNegativeSchema
  })
  .refine(({ start, end }) => start <= end, "a range ends at or after its start");

/** `#rrggbb`, `#rrggbbaa`, the name of a theme colour, `light-dark(a, b)` or `color-mix(in srgb, a 12%, b)`; the host resolves it at every paint. */
export const colorSchema = z.string().min(1);

/**
 * How the ranges look; a part left out is not painted, and with no style at all they look like search results. The
 * gutter icon is `gutter`, the one shape every gutter icon has; `gutterIcon` is its shorthand for an icon that only
 * informs, with `tooltip` as its tooltip.
 */
export const highlighterStyleSchema = z
  .object({
    background: colorSchema.optional(),
    gutterColor: colorSchema.optional(),
    /** A mark in the editor's overview ruler (the error stripe at the right edge), in this colour. */
    stripeColor: colorSchema.optional(),
    layer: z.enum(HighlighterLayer).optional(),
    tooltip: z.string().min(1).optional(),
    gutter: gutterMarkSchema.optional(),
    /**
     * The gutter icon alone.
     *
     * @deprecated Use `gutter: { icon }`, which also takes a click, a menu, a popup and an alignment.
     */
    gutterIcon: iconSchema.optional()
  })
  .transform(({ gutterIcon, gutter, ...style }) => {
    const mark =
      gutter ??
      (gutterIcon === undefined
        ? undefined
        : gutterMarkSchema.parse({
            icon: gutterIcon,
            tooltip: style.tooltip
          }));
    return {
      ...style,
      ...(mark === undefined ? {} : { gutter: mark })
    };
  });

/** Ranges of one file to mark, all in one style. */
const addHighlightersSchema = z.object({
  path: z.string().min(1),
  ranges: z.array(z.union([lineRangeSchema, offsetRangeSchema])),
  style: highlighterStyleSchema.optional()
});

/** The name the host gave a set of highlighters. */
const highlightersSchema = z.object({ highlighterId: nonNegativeSchema });

/** One range to mark: whole lines (`startLine`, `endLine`) or offsets (`start`, `end`). */
export type HighlightRange = z.infer<typeof addHighlightersSchema>["ranges"][number];
/** The look of a set of highlighters as it is written: a background, a stripe and an icon in the gutter, and the layer. */
export type HighlighterStyle = z.input<typeof highlighterStyleSchema>;
/** The look of a set of highlighters as the host gets it: the gutter icon is always `gutter`. */
export type WireHighlighterStyle = z.output<typeof highlighterStyleSchema>;
/** What `addHighlighters` takes. */
export type AddHighlighters = z.infer<typeof addHighlightersSchema>;
/** The payload and the answer naming one set of highlighters. */
type Highlighters = z.infer<typeof highlightersSchema>;

/** What each message of this area carries and what answering it returns. */
export interface DecorationsProtocolMap {
  [DecorationsMessageType.ADD_HIGHLIGHTERS]: ProtocolWithReturn<AddHighlighters, Highlighters>;
  [DecorationsMessageType.REMOVE_HIGHLIGHTERS]: ProtocolWithReturn<Highlighters, void>;
}

export const DECORATIONS_SCHEMAS = {
  [DecorationsMessageType.ADD_HIGHLIGHTERS]: {
    data: addHighlightersSchema,
    returns: highlightersSchema
  },
  [DecorationsMessageType.REMOVE_HIGHLIGHTERS]: {
    data: highlightersSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof DecorationsProtocolMap, MessageSchemas>;
