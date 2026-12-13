import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { iconSchema } from "#src/protocol/areas/language/document/language-document.js";
import { nonNegativeSchema, nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/**
 * The gutter, the strip beside the text that holds line numbers and icons: the host sends `gutterClicked` when the
 * user clicks a gutter icon or one of its menu entries, or a line of a gutter text column, that has an `onClick`.
 */
export const GutterMessageType = {
  GUTTER_CLICKED: "gutterClicked"
} as const;

/**
 * Where in the gutter an icon stands, as `GutterIconRenderer.Alignment` of the IntelliJ Platform: on the left, in
 * the middle beside the line numbers, or on the right next to the text.
 *
 * @see https://plugins.jetbrains.com/docs/intellij/line-marker-provider.html
 */
export const GutterAlignment = {
  LEFT: "left",
  CENTER: "center",
  RIGHT: "right"
} as const;

/** One of `GutterAlignment`'s values. */
export type GutterAlignment = (typeof GutterAlignment)[keyof typeof GutterAlignment];

/** Names a function the app kept; the host sends it back on a click. */
export const clickIdSchema = z.string().min(1);

/** An entry of a gutter icon's right-click menu, as the wire carries it: its function stays in the app. */
export const gutterMenuItemSchema = z.object({
  title: z.string().min(1),
  icon: iconSchema.optional(),
  clickId: clickIdSchema
});

/**
 * HTML shown under the pointer, as the wire carries it: each `<img>` it held is an `<icon src="N">` naming the N-th
 * of `images`, which the host draws as it draws any icon.
 */
export const gutterPopupSchema = z.object({
  html: z.string().min(1),
  images: z.array(iconSchema).default([])
});

/** `#rrggbb` or `#rrggbbaa`. */
const SWATCH_COLOR = /^#(?:[\da-f]{6}|[\da-f]{8})$/iu;

/**
 * The colors of a swatch the host paints as the IDE paints a CSS color in the gutter: one fills the square, several
 * split it side by side, the first on the left.
 */
export const swatchColorsSchema = z
  .array(z.string().regex(SWATCH_COLOR, 'a swatch color is written as hex: "#rrggbb" or "#rrggbbaa"'))
  .min(1, "a swatch needs at least one color");

/** A gutter icon the host paints as a color swatch, as the wire carries it. */
export const gutterSwatchSchema = z.object({
  colors: swatchColorsSchema
});

/**
 * A gutter icon as the wire carries it, whoever drew it (a line marker, a highlighter, a preview): one shape, one
 * renderer in the host. A click runs `clickId`'s function or shows `popup`; a right click lists `menu`.
 */
export const gutterMarkSchema = z.object({
  /** An icon, or `{ colors }`, a swatch the host paints. */
  icon: z.union([iconSchema, gutterSwatchSchema]),
  tooltip: z.string().min(1).optional(),
  /** What a screen reader says for the icon; the tooltip when left out. */
  label: z.string().min(1).optional(),
  alignment: z.enum(GutterAlignment).default(GutterAlignment.LEFT),
  clickId: clickIdSchema.optional(),
  /** HTML shown under the pointer on a click, or by the keyboard where the icon is. */
  popup: gutterPopupSchema.optional(),
  menu: z.array(gutterMenuItemSchema).default([])
});

/** A click in the gutter: the function it names, and the file, line (from zero) and offset it was on. */
const gutterClickSchema = z.object({
  clickId: clickIdSchema,
  path: z.string().min(1),
  line: nonNegativeSchema,
  offset: nonNegativeSchema
});

/** What `gutterClicked` carries. */
export type GutterClickMessage = z.infer<typeof gutterClickSchema>;

/** What each message of this area carries and what answering it returns. */
export interface GutterProtocolMap {
  [GutterMessageType.GUTTER_CLICKED]: ProtocolWithReturn<GutterClickMessage, void>;
}

export const GUTTER_SCHEMAS = {
  [GutterMessageType.GUTTER_CLICKED]: {
    data: gutterClickSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof GutterProtocolMap, MessageSchemas>;
