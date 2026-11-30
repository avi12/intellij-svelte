import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nothingSchema, optionalTextSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Secrets, kept by the IDE's password store: the app sends both. */
export const SecretsMessageType = {
  READ_SECRET: "readSecret",
  WRITE_SECRET: "writeSecret"
} as const;

/** The name a secret is kept under; the host adds the plugin's id, so two plugins never share one. */
const secretKeySchema = z.object({ key: z.string().min(1) });

/** A secret to keep, or `null` to forget the one kept. */
const secretValueSchema = secretKeySchema.extend({ value: z.string().nullable() });

/** The payload naming a secret. */
type SecretKey = z.infer<typeof secretKeySchema>;
/** The payload that stores a secret, or removes it when the value is `null`. */
type SecretValue = z.infer<typeof secretValueSchema>;

/** What each message of this area carries and what answering it returns. */
export interface SecretsProtocolMap {
  [SecretsMessageType.READ_SECRET]: ProtocolWithReturn<SecretKey, string | null>;
  [SecretsMessageType.WRITE_SECRET]: ProtocolWithReturn<SecretValue, void>;
}

export const SECRETS_SCHEMAS = {
  [SecretsMessageType.READ_SECRET]: {
    data: secretKeySchema,
    returns: optionalTextSchema
  },
  [SecretsMessageType.WRITE_SECRET]: {
    data: secretValueSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof SecretsProtocolMap, MessageSchemas>;
