import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { colorSchema } from "#src/protocol/areas/editor/markers/decorations.js";
import { clickIdSchema, gutterMenuItemSchema } from "#src/protocol/areas/editor/markers/gutter.js";
import { documentRequestSchema } from "#src/protocol/areas/language/document/language-document.js";
import { nonNegativeSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Gutter text columns: the host sends `gutterText` for a file a provider covers; a click comes back as `gutterClicked`. */
export const GutterTextMessageType = {
  GUTTER_TEXT: "gutterText"
} as const;

/**
 * One line of a gutter text column as the wire carries it, as `TextAnnotationGutterProvider` of the IntelliJ
 * Platform draws it (the column of VCS blame): its text, colours, weight, tooltip, click and right-click menu.
 */
export const gutterTextLineSchema = z.object({
  /** The line (from zero) the text stands beside. */
  line: nonNegativeSchema,
  text: z.string(),
  tooltip: z.string().min(1).optional(),
  color: colorSchema.optional(),
  background: colorSchema.optional(),
  isBold: z.boolean().default(false),
  isItalic: z.boolean().default(false),
  clickId: clickIdSchema.optional(),
  menu: z.array(gutterMenuItemSchema).default([])
});

/** Every line of one provider's column in a document, as the host gets them. */
const gutterTextSchema = z.array(gutterTextLineSchema);

/** What each message of this area carries and what answering it returns. */
export interface GutterTextProtocolMap {
  [GutterTextMessageType.GUTTER_TEXT]: ProtocolWithReturn<
    z.infer<typeof documentRequestSchema>,
    z.infer<typeof gutterTextSchema>
  >;
}

export const GUTTER_TEXT_SCHEMAS = {
  [GutterTextMessageType.GUTTER_TEXT]: {
    data: documentRequestSchema,
    returns: gutterTextSchema
  }
} as const satisfies Record<keyof GutterTextProtocolMap, MessageSchemas>;
