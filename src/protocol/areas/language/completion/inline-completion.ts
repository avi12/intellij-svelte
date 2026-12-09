import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { positionRequestSchema } from "#src/protocol/areas/language/document/language-document.js";
import { nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/**
 * Inline completion (ghost text): the host asks with `inlineComplete`, reads the rest of a streamed suggestion one
 * `nextInlineCompletion` at a time, and sends `cancelInlineCompletion` for one it no longer wants.
 */
export const InlineCompletionMessageType = {
  INLINE_COMPLETE: "inlineComplete",
  NEXT_INLINE_COMPLETION: "nextInlineCompletion",
  CANCEL_INLINE_COMPLETION: "cancelInlineCompletion"
} as const;

/** Names one suggestion being made, for the messages about it. */
const requestSchema = z.object({ requestId: z.string().min(1) });

/** The next piece of the ghost text: `null` for nothing, and `isDone` when no more follows. */
export const inlineChunkSchema = z.object({
  text: z.string().nullable(),
  isDone: z.boolean()
});

const inlineCompleteSchema = positionRequestSchema.extend(requestSchema.shape);

/** What each message of this area carries and what answering it returns. */
export interface InlineCompletionProtocolMap {
  [InlineCompletionMessageType.INLINE_COMPLETE]: ProtocolWithReturn<
    z.infer<typeof inlineCompleteSchema>,
    z.infer<typeof inlineChunkSchema>
  >;
  [InlineCompletionMessageType.NEXT_INLINE_COMPLETION]: ProtocolWithReturn<
    z.infer<typeof requestSchema>,
    z.infer<typeof inlineChunkSchema>
  >;
  [InlineCompletionMessageType.CANCEL_INLINE_COMPLETION]: ProtocolWithReturn<z.infer<typeof requestSchema>, void>;
}

export const INLINE_COMPLETION_SCHEMAS = {
  [InlineCompletionMessageType.INLINE_COMPLETE]: {
    data: inlineCompleteSchema,
    returns: inlineChunkSchema
  },
  [InlineCompletionMessageType.NEXT_INLINE_COMPLETION]: {
    data: requestSchema,
    returns: inlineChunkSchema
  },
  [InlineCompletionMessageType.CANCEL_INLINE_COMPLETION]: {
    data: requestSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof InlineCompletionProtocolMap, MessageSchemas>;
