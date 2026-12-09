import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { positionRequestSchema, textRangeSchema } from "#src/protocol/areas/language/document/language-document.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Hover: the host sends `hover` when the user asks for the documentation of a place in a file a provider covers. */
export const HoverMessageType = {
  HOVER: "hover"
} as const;

/**
 * The documentation of the stretch of text the pointer or the caret is in, or
 * nothing. The HTML may hold `<img>` with a `data:` or a `file:` source.
 */
export const hoverSchema = textRangeSchema.extend({ html: z.string().min(1) }).nullable();

/** The documentation of a stretch of text: `{ start, end, html }`. */
export type Hover = NonNullable<z.infer<typeof hoverSchema>>;

/** What each message of this area carries and what answering it returns. */
export interface HoverProtocolMap {
  [HoverMessageType.HOVER]: ProtocolWithReturn<z.infer<typeof positionRequestSchema>, Hover | null>;
}

export const HOVER_SCHEMAS = {
  [HoverMessageType.HOVER]: {
    data: positionRequestSchema,
    returns: hoverSchema
  }
} as const satisfies Record<keyof HoverProtocolMap, MessageSchemas>;
