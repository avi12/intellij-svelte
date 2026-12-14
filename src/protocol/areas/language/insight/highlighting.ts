import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { documentRequestSchema, textRangeSchema } from "#src/protocol/areas/language/document/language-document.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Semantic highlighting: the host sends `highlighting` for a file a provider covers, as the user edits it. */
export const HighlightingMessageType = {
  HIGHLIGHTING: "highlighting"
} as const;

/** One stretch of text to paint in one of the provider's styles, by the style's name. */
const highlightSchema = textRangeSchema
  .extend({ style: z.string().min(1) })
  .refine(({ start, end }) => start <= end, "a highlight ends at or after its start");

/** Every stretch a provider paints in a document. */
export const highlightsSchema = z.array(highlightSchema);

/** What each message of this area carries and what answering it returns. */
export interface HighlightingProtocolMap {
  [HighlightingMessageType.HIGHLIGHTING]: ProtocolWithReturn<
    z.infer<typeof documentRequestSchema>,
    z.infer<typeof highlightsSchema>
  >;
}

export const HIGHLIGHTING_SCHEMAS = {
  [HighlightingMessageType.HIGHLIGHTING]: {
    data: documentRequestSchema,
    returns: highlightsSchema
  }
} as const satisfies Record<keyof HighlightingProtocolMap, MessageSchemas>;
