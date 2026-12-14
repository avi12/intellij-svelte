import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { documentRequestSchema, textRangeSchema } from "#src/protocol/areas/language/document/language-document.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Spellchecking: the host sends `spellingRanges` for a file a spelling provider with a `run` covers. */
export const SpellingMessageType = {
  SPELLING_RANGES: "spellingRanges"
} as const;

/**
 * Where the spellchecker looks in a document: only inside `check` when it is given (the whole text when it is not),
 * and never inside `ignore`.
 */
export const spellingRangesSchema = z.object({
  check: z.array(textRangeSchema).nullable().default(null),
  ignore: z.array(textRangeSchema).default([])
});

/** What a spelling provider's `run` returns: the stretches to check, the ones to leave alone, or both. */
export type SpellingRanges = z.input<typeof spellingRangesSchema>;

/** What each message of this area carries and what answering it returns. */
export interface SpellingProtocolMap {
  [SpellingMessageType.SPELLING_RANGES]: ProtocolWithReturn<
    z.infer<typeof documentRequestSchema>,
    z.infer<typeof spellingRangesSchema>
  >;
}

export const SPELLING_SCHEMAS = {
  [SpellingMessageType.SPELLING_RANGES]: {
    data: documentRequestSchema,
    returns: spellingRangesSchema
  }
} as const satisfies Record<keyof SpellingProtocolMap, MessageSchemas>;
