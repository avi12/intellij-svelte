import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { textEditSchema } from "#src/protocol/areas/editor/documents.js";
import { positionRequestSchema } from "#src/protocol/areas/language/document/language-document.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Intentions: the host sends `intentions` when the Alt+Enter menu opens in a file a provider covers. */
export const IntentionsMessageType = {
  INTENTIONS: "intentions"
} as const;

const intentionSchema = z.object({
  title: z.string().min(1),
  edits: z.array(textEditSchema).min(1)
});

/** The intentions available at the caret: the first is the menu entry, the others are listed under it. */
export const intentionsSchema = z.array(intentionSchema);

/** One action of the Alt+Enter menu: a title and the replacements it makes, counted in the text the provider saw. */
export type Intention = z.infer<typeof intentionSchema>;

/** What each message of this area carries and what answering it returns. */
export interface IntentionsProtocolMap {
  [IntentionsMessageType.INTENTIONS]: ProtocolWithReturn<z.infer<typeof positionRequestSchema>, Intention[]>;
}

export const INTENTIONS_SCHEMAS = {
  [IntentionsMessageType.INTENTIONS]: {
    data: positionRequestSchema,
    returns: intentionsSchema
  }
} as const satisfies Record<keyof IntentionsProtocolMap, MessageSchemas>;
