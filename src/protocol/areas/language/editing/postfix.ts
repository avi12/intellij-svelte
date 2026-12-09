import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { positionRequestSchema } from "#src/protocol/areas/language/document/language-document.js";
import { nonNegativeSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/**
 * Templates that rewrite a piece of text: the host sends `expandPostfix` once the user chose `expression.key`, and
 * `expandSurround` once they chose a Surround With template for a selection.
 */
export const PostfixMessageType = {
  EXPAND_POSTFIX: "expandPostfix",
  EXPAND_SURROUND: "expandSurround"
} as const;

const expandPostfixSchema = positionRequestSchema.extend({
  key: z.string().min(1),
  /** Where the expression starts; it ends at `offset`. */
  start: nonNegativeSchema,
  expression: z.string().min(1)
});

/** What takes the expression's place: the text, and where in it the caret goes. */
export const postfixResultSchema = z
  .object({
    text: z.string(),
    /** Where the caret goes, counted from the start of `text`; left out, at its end. */
    caret: nonNegativeSchema.optional()
  })
  .refine(({ text, caret }) => caret === undefined || caret <= text.length, "caret is a place inside text");

/** What takes the expression's place: the text, and where in it the caret goes. */
export type PostfixResult = z.infer<typeof postfixResultSchema>;

/** What each message of this area carries and what answering it returns. */
export interface PostfixProtocolMap {
  [PostfixMessageType.EXPAND_POSTFIX]: ProtocolWithReturn<z.infer<typeof expandPostfixSchema>, PostfixResult | null>;
  [PostfixMessageType.EXPAND_SURROUND]: ProtocolWithReturn<z.infer<typeof expandPostfixSchema>, PostfixResult | null>;
}

export const POSTFIX_SCHEMAS = {
  [PostfixMessageType.EXPAND_POSTFIX]: {
    data: expandPostfixSchema,
    returns: postfixResultSchema.nullable()
  },
  [PostfixMessageType.EXPAND_SURROUND]: {
    data: expandPostfixSchema,
    returns: postfixResultSchema.nullable()
  }
} as const satisfies Record<keyof PostfixProtocolMap, MessageSchemas>;
