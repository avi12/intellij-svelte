import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { colorSchema, highlighterStyleSchema } from "#src/protocol/areas/editor/markers/decorations.js";
import { documentRequestSchema, imageSchema } from "#src/protocol/areas/language/document/language-document.js";
import { nonNegativeSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Editor previews: the host sends `previews` for a file one of the plugin's `<name>.previews.ts` covers. */
export const PreviewsMessageType = {
  PREVIEWS: "previews"
} as const;

/** Where a preview's attachment (`image`, `color` or `text`) is drawn relative to its range. */
export const PreviewPlacement = {
  /** Inside the line, before the range's first character (the default). */
  BEFORE: "before",
  /** Inside the line, after the range's last character. */
  AFTER: "after",
  /** No attachment: only the type's styling (background, gutter icon, error stripe) and the hover cover the range. */
  RANGE: "range",
  /** After the last character of the range's last line (IntelliJ only). */
  LINE_END: "lineEnd",
  /** On a line of its own above the range's first line (IntelliJ only). */
  ABOVE: "above"
} as const;

/** One of `PreviewPlacement`'s values. */
export type PreviewPlacement = (typeof PreviewPlacement)[keyof typeof PreviewPlacement];

/** One preview as the host draws it: the plugin's `type` and `renderOptions` are already merged into `style`. */
const previewItemSchema = z
  .strictObject({
    start: nonNegativeSchema,
    end: nonNegativeSchema,
    placement: z.enum(PreviewPlacement),
    image: imageSchema.optional(),
    color: colorSchema.optional(),
    text: z.string().min(1).optional(),
    fontFamily: z.string().min(1).optional(),
    /** Text, or HTML starting with `<html>`, shown while the pointer rests on the range or the attachment. */
    hover: z.string().min(1).optional(),
    style: highlighterStyleSchema.optional()
  })
  .refine(({ start, end }) => start <= end, "a preview's range ends at or after its start");

/** Every preview of one provider in a document. */
export const previewItemsSchema = z.array(previewItemSchema);

/** One preview as the app writes it, before its style's shorthands are read. */
export type WrittenPreviewItem = z.input<typeof previewItemSchema>;

/** What each message of this area carries and what answering it returns. */
export interface PreviewsProtocolMap {
  [PreviewsMessageType.PREVIEWS]: ProtocolWithReturn<
    z.infer<typeof documentRequestSchema>,
    z.infer<typeof previewItemsSchema>
  >;
}

export const PREVIEWS_SCHEMAS = {
  [PreviewsMessageType.PREVIEWS]: {
    data: documentRequestSchema,
    returns: previewItemsSchema
  }
} as const satisfies Record<keyof PreviewsProtocolMap, MessageSchemas>;
