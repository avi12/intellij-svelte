import { z } from "zod";

import { imageSchema } from "#src/protocol/areas/language/document/image.js";
import { nonNegativeSchema } from "#src/protocol/schemas/message-schemas.js";

// What the five language-feature areas (diagnostics, inlays, completion,
// hover, references) share: the document the host asks about and the shapes
// their answers are made of. Offsets count UTF-16 code units, as the indexes
// of a JavaScript string do.

/** The text of one file at one version: what a provider's `run` is given. */
const languageDocumentSchema = z.object({
  /** The absolute path of the file, with forward slashes. */
  path: z.string(),
  /** The id of the IDE's language for the file, in lower case (`markdown`, `typescript`, `text`). */
  languageId: z.string(),
  text: z.string(),
  /** Changes whenever the text does; an answer for an older version is dropped by the host. */
  version: nonNegativeSchema
});

/** The text of one file at one version: what a provider's `run` is given. */
export type LanguageDocument = z.infer<typeof languageDocumentSchema>;

/** What the host sends: a document, and the provider (the entrypoint's name) that is asked about it. */
export const documentRequestSchema = languageDocumentSchema.extend({ provider: z.string().min(1) });

/** A document and a place in it, for the features that answer about the caret or the pointer. */
export const positionRequestSchema = documentRequestSchema.extend({ offset: nonNegativeSchema });

/** A document and a place in it: what the `run` of a completion or hover provider is given. */
export type DocumentPosition = LanguageDocument & { readonly offset: number };

/** A stretch of the document, from `start` up to but not including `end`. */
export const textRangeSchema = z.object({
  start: nonNegativeSchema,
  end: nonNegativeSchema
});

/** A stretch of a document, from `start` up to but not including `end`. */
export type TextRange = z.infer<typeof textRangeSchema>;

/** An icon: the name of a field of the IDE's icons (`AllIcons.General.Warning`), or a picture. */
export const iconSchema = z.union([z.string().startsWith("AllIcons."), imageSchema]);

/** An icon as the protocol carries it: the name of an icon of the IDE, or `{ svg }` / `{ png }`. */
export type IconSource = z.input<typeof iconSchema>;

export { imageSchema };

/**
 * A picture as a provider writes it: `{ svg }`, `{ png }` (any raster format, base64), `{ dataUri }`,
 * `{ glyph: { fontFamily, codePoint, color? } }` or `{ text, fontFamily, color? }`.
 *
 * @example
 * const icon: LanguageImage = { glyph: { fontFamily: "Segoe Fluent Icons", codePoint: 0xe700 } };
 * const label: LanguageImage = { text: "4.5:1", fontFamily: "Inter", color: "#2e7d32" };
 * const photo: LanguageImage = { dataUri: "data:image/webp;base64,UklGR..." };
 */
export type LanguageImage = z.input<typeof imageSchema>;

/** A picture as the host gets it: `{ dataUri }` is already turned into `{ svg }` or `{ png }`. */
export type WireImage = z.infer<typeof imageSchema>;
