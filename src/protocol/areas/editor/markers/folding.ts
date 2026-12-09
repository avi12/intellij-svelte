import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { documentRequestSchema, textRangeSchema } from "#src/protocol/areas/language/document/language-document.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Code folding: the host sends `foldingRanges` for a file one of the plugin's providers covers. */
export const FoldingMessageType = {
  FOLDING_RANGES: "foldingRanges"
} as const;

const DEFAULT_PLACEHOLDER = "...";

const foldingRangeSchema = textRangeSchema.extend({
  /** What stands for the text while it is folded. */
  placeholder: z.string().min(1).default(DEFAULT_PLACEHOLDER),
  /** Folded when the file opens. */
  isCollapsed: z.boolean().default(false)
});

/** Every range a provider lets the editor fold in a document. */
export const foldingRangesSchema = z.array(foldingRangeSchema);

/** A stretch of the document the editor can fold, from `start` up to but not including `end`. */
export type FoldingRange = z.input<typeof foldingRangeSchema>;

/** What each message of this area carries and what answering it returns. */
export interface FoldingProtocolMap {
  [FoldingMessageType.FOLDING_RANGES]: ProtocolWithReturn<
    z.infer<typeof documentRequestSchema>,
    z.infer<typeof foldingRangesSchema>
  >;
}

export const FOLDING_SCHEMAS = {
  [FoldingMessageType.FOLDING_RANGES]: {
    data: documentRequestSchema,
    returns: foldingRangesSchema
  }
} as const satisfies Record<keyof FoldingProtocolMap, MessageSchemas>;
