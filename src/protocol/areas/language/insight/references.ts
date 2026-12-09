import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { documentRequestSchema, textRangeSchema } from "#src/protocol/areas/language/document/language-document.js";
import { nonNegativeSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** References: the host sends `references` for a file one of the plugin's providers covers. */
export const ReferencesMessageType = {
  REFERENCES: "references"
} as const;

/** A place a link leads: a file, and where in it. With no offsets it is the file itself. */
export const linkTargetSchema = z.object({
  path: z.string().min(1),
  start: nonNegativeSchema.default(0),
  end: nonNegativeSchema.default(0)
});

/** A place a link leads: a file, and where in it. */
export type LinkTarget = z.input<typeof linkTargetSchema>;

/**
 * A stretch of the document that names something elsewhere: the file it is
 * in and, when it is a part of that file, where. A target with no range is
 * the file itself.
 */
const referenceSchema = textRangeSchema.extend({
  target: linkTargetSchema,
  /** Renaming the target replaces `start..end` with the new name; for a link whose whole range is that name. */
  canRename: z.boolean().default(false)
});

/** Every link a provider found in a document. */
export const referencesSchema = z.array(referenceSchema);

/** A link from a stretch of the document to a file, or to a stretch of one. */
export type Reference = z.input<typeof referenceSchema>;

/** What each message of this area carries and what answering it returns. */
export interface ReferencesProtocolMap {
  [ReferencesMessageType.REFERENCES]: ProtocolWithReturn<
    z.infer<typeof documentRequestSchema>,
    z.infer<typeof referencesSchema>
  >;
}

export const REFERENCES_SCHEMAS = {
  [ReferencesMessageType.REFERENCES]: {
    data: documentRequestSchema,
    returns: referencesSchema
  }
} as const satisfies Record<keyof ReferencesProtocolMap, MessageSchemas>;
