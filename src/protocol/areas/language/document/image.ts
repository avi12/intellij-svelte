import { z } from "zod";

import { decodableRaster } from "#src/native-addon/raster.js";

/** The largest code point Unicode has. */
const MAX_CODE_POINT = 0x10_ff_ff;

/** `#rgb`, `#rgba`, `#rrggbb` or `#rrggbbaa`. */
const HEX_COLOR = /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/iu;

/** `data:image/<type>;base64,<payload>`. */
const IMAGE_DATA_URI = /^data:image\/(?<type>[\w.+-]+);base64,(?<payload>[A-Za-z\d+/]+={0,2})$/u;

export const colorSchema = z.string().regex(HEX_COLOR, 'a color is written as hex: "#rrggbb" or "#rrggbbaa"');

const FONT_WEIGHT_KEYWORDS = {
  normal: 400,
  bold: 700
} as const;

/** `100` to `900` in steps of a hundred, or `"normal"` (400) or `"bold"` (700), as CSS `font-weight` without the relative keywords. */
const FONT_WEIGHT_HELP = 'fontWeight is 100, 200, 300, 400, 500, 600, 700, 800 or 900, or "normal" or "bold"';

const fontWeightSchema = z
  .union(
    [
      z.enum(["normal", "bold"]).transform(keyword => FONT_WEIGHT_KEYWORDS[keyword]),
      z
        .number()
        .int()
        .min(100)
        .max(900)
        .refine(weight => weight % 100 === 0, FONT_WEIGHT_HELP)
    ],
    FONT_WEIGHT_HELP
  )
  .optional();

const fontStyleSchema = z
  .enum(["normal", "italic", "oblique"], 'fontStyle is "normal", "italic" or "oblique"')
  .optional();

/** What the glyph and text pictures share: the font they are set in, their color and their height. */
const typesetSchema = {
  fontFamily: z.string().min(1, 'name the font the picture is set in, for example "Segoe Fluent Icons"'),
  /** A font file (`.ttf`, `.otf`) to load by its absolute path, for a font the machine does not have installed. */
  fontFile: z.string().min(1).optional(),
  /**
   * How heavy the letters are, as CSS `font-weight`: `100` to `900`, `"normal"` or `"bold"`; sent as a number.
   * @example
   * { text: "Bold", fontFamily: "Inter", fontWeight: "bold" }
   * { glyph: { fontFamily: "Segoe Fluent Icons", codePoint: 0xe700, fontWeight: 600 } }
   * { text: "Light", fontFamily: "Inter", fontWeight: 300 }
   */
  fontWeight: fontWeightSchema,
  /**
   * Slant of the letters, as CSS `font-style`.
   * @example
   * { text: "Note", fontFamily: "Inter", fontStyle: "italic" }
   * { text: "Note", fontFamily: "Inter", fontStyle: "oblique" }
   * { glyph: { fontFamily: "Inter", codePoint: 0x61, fontStyle: "italic" } }
   */
  fontStyle: fontStyleSchema,
  /** The color of the letters: `#rrggbb` or `#rrggbbaa`; the editor's text color when left out. */
  color: colorSchema.optional(),
  /** The height of the picture in logical pixels (16 for a glyph, the editor's text height for a text). */
  size: z.number().positive().optional()
};

/**
 * One character of a font, drawn by the IDE where it is shown: send a code point instead of a picture, and a
 * list of thousands of icons stays a few bytes per row.
 */
export const glyphImageSchema = z
  .object({
    glyph: z
      .object({
        ...typesetSchema,
        /** The Unicode code point of the character, for example `0xe700`. */
        codePoint: z
          .number()
          .int()
          .min(0)
          .max(MAX_CODE_POINT, `a code point is at most 0x10ffff, as in String.fromCodePoint`)
      })
      .strict()
  })
  .strict();

/** A short text drawn as a picture, in the font and color it names. */
export const textImageSchema = z
  .object({
    ...typesetSchema,
    text: z.string().min(1, "a text picture needs the text to draw"),
    /**
     * A line through or under the text, as CSS `text-decoration-line`; a glyph has none.
     * @example
     * { text: "Link", fontFamily: "Inter", textDecoration: "underline" }
     * { text: "Old", fontFamily: "Inter", textDecoration: "line-through" }
     * { text: "Plain", fontFamily: "Inter", textDecoration: "none" }
     */
    textDecoration: z
      .enum(["none", "underline", "line-through"], 'textDecoration is "none", "underline" or "line-through"')
      .optional()
  })
  .strict();

/**
 * A picture from a data URI: an SVG becomes `{ svg }`, any other type is raster bytes the IDE decodes by what they
 * are (PNG, JPEG, GIF, BMP and what else the JVM reads; a WebP is redrawn as PNG first), carried as `{ png }`.
 */
export const dataUriImageSchema = z
  .object({
    dataUri: z
      .string()
      .regex(
        IMAGE_DATA_URI,
        'a dataUri is "data:image/<type>;base64,<payload>", for example "data:image/webp;base64,..."'
      )
  })
  .strict()
  .transform(({ dataUri }) => {
    const { type = "", payload = "" } = IMAGE_DATA_URI.exec(dataUri)?.groups ?? {};
    return type.startsWith("svg")
      ? ({ svg: Buffer.from(payload, "base64").toString("utf8") } as const)
      : ({ png: decodableRaster(payload) } as const);
  });

/** A picture the IDE has drawn for the app to keep: vectors as they were, any raster as `{ png }`. */
export const renderedImageSchema = z.union([
  z.object({ svg: z.string().min(1) }).strict(),
  z.object({ png: z.base64().min(1) }).strict()
]);

/**
 * A picture a provider draws: `{ svg }` source, `{ png }` base64 bytes (any raster format), `{ dataUri }`,
 * `{ glyph: { fontFamily, codePoint, color? } }` or `{ text, fontFamily, color? }`.
 */
export const imageSchema = z.union([renderedImageSchema, glyphImageSchema, textImageSchema, dataUriImageSchema]);
