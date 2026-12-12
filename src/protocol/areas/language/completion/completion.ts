import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { imageSchema, positionRequestSchema } from "#src/protocol/areas/language/document/language-document.js";
import { nonNegativeSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Completion: the host sends `complete` when the user asks for suggestions in a file a provider covers. */
export const CompletionMessageType = {
  COMPLETE: "complete"
} as const;

/** How a suggestion looks in the list. */
const presentationSchema = z.object({
  label: z.string().min(1),
  /** Grey text at the right of the row. */
  detail: z.string().optional(),
  /** The icon of the row, drawn 16 by 16; identical icons are sent once, whatever the number of rows. */
  image: imageSchema.optional(),
  /** The icon of the row by its id in the answer's `images`: rows that share an icon name it instead of repeating it. */
  imageId: z.string().min(1).optional(),
  /** A font to show a sample of as the icon, when there is no image. */
  fontFamily: z.string().min(1).optional(),
  /** HTML for the quick documentation popup of the row. */
  documentation: z.string().min(1).optional(),
  /** Higher rows come first; rows without it count as 0, as the IDE's own do. */
  priority: z.number().optional(),
  /**
   * Orders rows of the same `priority`: the smaller text comes first, compared by UTF-16 code units, as the
   * Language Server Protocol's `sortText`. When any row has one, a row without it counts as its `label`.
   */
  sortText: z.string().optional(),
  /**
   * Adds this row's `detail`, icon and `documentation` to the IDE's own row of the same `label` instead of adding a
   * row: no second row appears. When the IDE offers no such row, this one is shown as an ordinary row.
   */
  enrich: z.boolean().optional()
});

/**
 * One suggestion as a provider writes it. Choosing it replaces
 * `replaceStart..replaceEnd` with `insertText`; left out, the text is the
 * label and the range is the word that ends at the caret.
 */
const suggestionSchema = presentationSchema.extend({
  insertText: z.string().optional(),
  replaceStart: nonNegativeSchema.optional(),
  replaceEnd: nonNegativeSchema.optional()
});

/** One suggestion as the host gets it: what it inserts and where are always said. */
const completionItemSchema = presentationSchema.extend({
  insertText: z.string(),
  replaceStart: nonNegativeSchema,
  replaceEnd: nonNegativeSchema
});

/** What a provider may return: the suggestions, or with them the pictures they share by id. */
export const completionResultSchema = z.union([
  z.array(suggestionSchema),
  z.object({
    items: z.array(suggestionSchema),
    images: z.record(z.string().min(1), imageSchema).default({})
  })
]);

/** What the host gets: the suggestions, and every picture once, by the id the suggestions name. */
const completionAnswerSchema = z.object({
  items: z.array(completionItemSchema),
  images: z.record(z.string().min(1), imageSchema)
});

/** What a completion provider's `run` returns: the suggestions, or `{ items, images }` to share pictures by id. */
export type CompletionResult = z.input<typeof completionResultSchema>;

/** One suggestion: only `label` is required. */
export type CompletionItem = z.infer<typeof suggestionSchema>;

/** What each message of this area carries and what answering it returns. */
export interface CompletionProtocolMap {
  [CompletionMessageType.COMPLETE]: ProtocolWithReturn<
    z.infer<typeof positionRequestSchema>,
    z.infer<typeof completionAnswerSchema>
  >;
}

export const COMPLETION_SCHEMAS = {
  [CompletionMessageType.COMPLETE]: {
    data: positionRequestSchema,
    returns: completionAnswerSchema
  }
} as const satisfies Record<keyof CompletionProtocolMap, MessageSchemas>;
