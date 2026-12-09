import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { textEditSchema } from "#src/protocol/areas/editor/documents.js";
import { positionRequestSchema } from "#src/protocol/areas/language/document/language-document.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Typing: the host sends `typed` after a character is in the document, and never waits for the answer. */
export const TypingMessageType = {
  TYPED: "typed"
} as const;

const typedRequestSchema = positionRequestSchema.extend({
  /** The character just typed; `offset` is where the caret is, after it. */
  typed: z.string().min(1)
});

/** The edits to make, offsets counted in the `text` that was sent. */
export const typedAnswerSchema = z.object({ edits: z.array(textEditSchema) });

/** What an `onTyped` is given: the document right after the character, the caret and the character. */
export type TypedEvent = Omit<z.infer<typeof typedRequestSchema>, "provider">;

/** What each message of this area carries and what answering it returns. */
export interface TypingProtocolMap {
  [TypingMessageType.TYPED]: ProtocolWithReturn<z.infer<typeof typedRequestSchema>, z.infer<typeof typedAnswerSchema>>;
}

export const TYPING_SCHEMAS = {
  [TypingMessageType.TYPED]: {
    data: typedRequestSchema,
    returns: typedAnswerSchema
  }
} as const satisfies Record<keyof TypingProtocolMap, MessageSchemas>;
