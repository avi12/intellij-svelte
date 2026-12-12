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
  EXPAND_SURROUND: "expandSurround",
  SURROUND_COMPONENTS: "surroundComponents"
} as const;

const expandPostfixSchema = positionRequestSchema.extend({
  key: z.string().min(1),
  /** Where the expression starts; it ends at `offset`. */
  start: nonNegativeSchema,
  expression: z.string().min(1)
});

const surroundComponentsRequestSchema = expandPostfixSchema.omit({ key: true });

/** One component the Surround With list offers for a selection, as the app answers `surroundComponents`. */
export const surroundComponentEntrySchema = z.object({
  name: z.string().min(1),
  /** Attributes written after the name, such as `variant="accent"`. */
  attributes: z.string().optional(),
  /** What the list shows; left out, `Surround with <name>`. */
  label: z.string().min(1).optional(),
  /** Where the component comes from; the result then carries the `<script>` import when the file lacks it. */
  import: z
    .object({
      from: z.string().min(1),
      /** A default import (`import Name from`) rather than a named one (`import { Name } from`). */
      isDefault: z.boolean().optional()
    })
    .optional()
});

/** What takes the expression's place: the text, and where in it the caret goes. */
export const postfixResultSchema = z
  .object({
    text: z.string(),
    /** Where the caret goes, counted from the start of `text`; left out, at its end. */
    caret: nonNegativeSchema.optional(),
    /** Text inserted elsewhere in the same undoable command, at offsets of the file as it was (such as an import). */
    insertions: z
      .array(
        z.object({
          offset: nonNegativeSchema,
          text: z.string()
        })
      )
      .optional()
  })
  .refine(({ text, caret }) => caret === undefined || caret <= text.length, "caret is a place inside text");

/** What takes the expression's place: the text, and where in it the caret goes. */
export type PostfixResult = z.infer<typeof postfixResultSchema>;

/** What each message of this area carries and what answering it returns. */
export interface PostfixProtocolMap {
  [PostfixMessageType.EXPAND_POSTFIX]: ProtocolWithReturn<z.infer<typeof expandPostfixSchema>, PostfixResult | null>;
  [PostfixMessageType.EXPAND_SURROUND]: ProtocolWithReturn<z.infer<typeof expandPostfixSchema>, PostfixResult | null>;
  [PostfixMessageType.SURROUND_COMPONENTS]: ProtocolWithReturn<
    z.infer<typeof surroundComponentsRequestSchema>,
    z.infer<typeof surroundComponentEntrySchema>[]
  >;
}

export const POSTFIX_SCHEMAS = {
  [PostfixMessageType.EXPAND_POSTFIX]: {
    data: expandPostfixSchema,
    returns: postfixResultSchema.nullable()
  },
  [PostfixMessageType.EXPAND_SURROUND]: {
    data: expandPostfixSchema,
    returns: postfixResultSchema.nullable()
  },
  [PostfixMessageType.SURROUND_COMPONENTS]: {
    data: surroundComponentsRequestSchema,
    returns: z.array(surroundComponentEntrySchema)
  }
} as const satisfies Record<keyof PostfixProtocolMap, MessageSchemas>;
