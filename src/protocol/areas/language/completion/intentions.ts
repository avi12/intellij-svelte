import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { fixSchema } from "#src/protocol/areas/language/completion/fixes.js";
import type { Fix } from "#src/protocol/areas/language/completion/fixes.js";
import { positionRequestSchema } from "#src/protocol/areas/language/document/language-document.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Intentions: the host sends `intentions` when the Alt+Enter menu opens in a file a provider covers. */
export const IntentionsMessageType = {
  INTENTIONS: "intentions"
} as const;

/** The intentions available at the caret as the host gets them: the first is the menu entry, the others under it. */
export const intentionsSchema = z.array(fixSchema);

/**
 * One action of the Alt+Enter menu: a title, the replacements it makes (in this file or others), where the caret goes
 * after and a `command` to run, as a provider writes it.
 */
export type Intention = Fix;

/** What each message of this area carries and what answering it returns. */
export interface IntentionsProtocolMap {
  [IntentionsMessageType.INTENTIONS]: ProtocolWithReturn<
    z.infer<typeof positionRequestSchema>,
    z.infer<typeof intentionsSchema>
  >;
}

export const INTENTIONS_SCHEMAS = {
  [IntentionsMessageType.INTENTIONS]: {
    data: positionRequestSchema,
    returns: intentionsSchema
  }
} as const satisfies Record<keyof IntentionsProtocolMap, MessageSchemas>;
