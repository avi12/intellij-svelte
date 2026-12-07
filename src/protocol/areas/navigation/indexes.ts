import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nonNegativeSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** The plugin's own indexes: the app asks the host, which reads the IDE's index storage. */
export const IndexesMessageType = {
  QUERY_INDEX: "queryIndex",
  ALL_INDEX_KEYS: "allIndexKeys"
} as const;

const occurrenceSchema = z.object({
  key: z.string(),
  path: z.string().min(1),
  start: nonNegativeSchema,
  end: nonNegativeSchema
});

/** One match an index holds: its key, and where in which file the key stands. */
export type IndexOccurrence = z.infer<typeof occurrenceSchema>;

const queryIndexSchema = z.object({
  name: z.string().min(1),
  key: z.string().optional()
});
const allIndexKeysSchema = z.object({ name: z.string().min(1) });
const occurrencesSchema = z.array(occurrenceSchema);
const keysSchema = z.array(z.string());

/** What each message of this area carries and what answering it returns. */
export interface IndexesProtocolMap {
  [IndexesMessageType.QUERY_INDEX]: ProtocolWithReturn<
    z.infer<typeof queryIndexSchema>,
    z.infer<typeof occurrencesSchema>
  >;
  [IndexesMessageType.ALL_INDEX_KEYS]: ProtocolWithReturn<
    z.infer<typeof allIndexKeysSchema>,
    z.infer<typeof keysSchema>
  >;
}

export const INDEXES_SCHEMAS = {
  [IndexesMessageType.QUERY_INDEX]: {
    data: queryIndexSchema,
    returns: occurrencesSchema
  },
  [IndexesMessageType.ALL_INDEX_KEYS]: {
    data: allIndexKeysSchema,
    returns: keysSchema
  }
} as const satisfies Record<keyof IndexesProtocolMap, MessageSchemas>;
