import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { positionRequestSchema } from "#src/protocol/areas/language/document/language-document.js";
import { nonNegativeSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Signature help (parameter info): the host sends `signatureHelp` for the caret inside a call. */
export const SignatureHelpMessageType = {
  SIGNATURE_HELP: "signatureHelp"
} as const;

const signatureSchema = z.object({
  /** The whole signature as it is shown: `rgb(red, green, blue)`. */
  label: z.string().min(1),
  /** The parameters as they appear inside `label`, in order; the active one is shown in bold. */
  parameters: z.array(z.string().min(1)).default([])
});

const signatureHelpSchema = z.object({
  signatures: z.array(signatureSchema).min(1),
  /** Where the arguments begin; the popup stays while the caret is past it. The caret when left out. */
  start: nonNegativeSchema.optional(),
  activeSignature: nonNegativeSchema.default(0),
  activeParameter: nonNegativeSchema.default(0)
});

/** The answer: the help for the caret, or null outside a call. */
export const signatureHelpAnswerSchema = signatureHelpSchema.nullable();

/** What `run` of a signature help provider returns: only the signatures' labels are required. */
export type SignatureHelp = z.input<typeof signatureHelpSchema>;

/** What each message of this area carries and what answering it returns. */
export interface SignatureHelpProtocolMap {
  [SignatureHelpMessageType.SIGNATURE_HELP]: ProtocolWithReturn<
    z.infer<typeof positionRequestSchema>,
    z.infer<typeof signatureHelpAnswerSchema>
  >;
}

export const SIGNATURE_HELP_SCHEMAS = {
  [SignatureHelpMessageType.SIGNATURE_HELP]: {
    data: positionRequestSchema,
    returns: signatureHelpAnswerSchema
  }
} as const satisfies Record<keyof SignatureHelpProtocolMap, MessageSchemas>;
