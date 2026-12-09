import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { documentRequestSchema, textRangeSchema } from "#src/protocol/areas/language/document/language-document.js";
import { nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/**
 * Code vision: the host sends `codeVision` for a file a provider covers, and `codeVisionClick` when the user clicks
 * an entry that has an `onClick`.
 */
export const CodeVisionMessageType = {
  CODE_VISION: "codeVision",
  CODE_VISION_CLICK: "codeVisionClick"
} as const;

const codeVisionEntrySchema = textRangeSchema.extend({
  /** The grey text above the line of `start`, like `3 usages`. */
  text: z.string().min(1),
  tooltip: z.string().min(1).optional(),
  /** Names the `onClick` the app kept; absent for text that only informs. */
  clickId: z.string().optional()
});

/** Every entry a provider puts in a document. */
export const codeVisionSchema = z.array(codeVisionEntrySchema);

/** A click on what a provider returned: the provider and the id of the kept function. */
const clickSchema = z.object({
  provider: z.string().min(1),
  clickId: z.string().min(1)
});

/** What each message of this area carries and what answering it returns. */
export interface CodeVisionProtocolMap {
  [CodeVisionMessageType.CODE_VISION]: ProtocolWithReturn<
    z.infer<typeof documentRequestSchema>,
    z.infer<typeof codeVisionSchema>
  >;
  [CodeVisionMessageType.CODE_VISION_CLICK]: ProtocolWithReturn<z.infer<typeof clickSchema>, void>;
}

export const CODE_VISION_SCHEMAS = {
  [CodeVisionMessageType.CODE_VISION]: {
    data: documentRequestSchema,
    returns: codeVisionSchema
  },
  [CodeVisionMessageType.CODE_VISION_CLICK]: {
    data: clickSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof CodeVisionProtocolMap, MessageSchemas>;
