import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nonNegativeSchema, nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/**
 * The plugin's own indexes: the app asks the host, which reads the IDE's index storage. A project may have no index for
 * as long as it is open, so every answer says with `hasIndex` whether there was one to read, and the host tells the app
 * when the project gets or loses it.
 */
export const IndexesMessageType = {
  QUERY_INDEX: "queryIndex",
  ALL_INDEX_KEYS: "allIndexKeys",
  /** The app asks whether the project has an index now. */
  READ_INDEX_STATE: "readIndexState",
  /** The host tells the app that the project got or lost its index. */
  INDEX_STATE_CHANGED: "indexStateChanged"
} as const;

const occurrenceSchema = z.object({
  key: z.string(),
  path: z.string().min(1),
  start: nonNegativeSchema,
  end: nonNegativeSchema
});

/** One match an index holds: its key, and where in which file the key stands. */
export type IndexOccurrence = z.infer<typeof occurrenceSchema>;

const allIndexKeysSchema = z.object({
  name: z.string().min(1),
  /** How long the host may wait for an index, in milliseconds: 0 reads what there is now, null waits with no limit. */
  timeoutMs: nonNegativeSchema.nullable()
});
const queryIndexSchema = allIndexKeysSchema.extend({ key: z.string().optional() });

/** The answer when the wait ended and the project still had no index: nothing was read, which is not "no matches". */
const noIndexSchema = z.object({ hasIndex: z.literal(false) });
const occurrencesAnswerSchema = z.discriminatedUnion("hasIndex", [
  z.object({
    hasIndex: z.literal(true),
    occurrences: z.array(occurrenceSchema)
  }),
  noIndexSchema
]);
const keysAnswerSchema = z.discriminatedUnion("hasIndex", [
  z.object({
    hasIndex: z.literal(true),
    keys: z.array(z.string())
  }),
  noIndexSchema
]);

const indexStateSchema = z.object({
  hasIndex: z.boolean(),
  /**
   * Grows with each change. The answer to `readIndexState` and an `indexStateChanged` can pass each other on their way,
   * so the app keeps the state with the higher number.
   */
  revision: nonNegativeSchema
});

/** Whether the project has an index, and which of its changes says so. */
export type IndexState = z.infer<typeof indexStateSchema>;

/** What each message of this area carries and what answering it returns. */
export interface IndexesProtocolMap {
  [IndexesMessageType.QUERY_INDEX]: ProtocolWithReturn<
    z.infer<typeof queryIndexSchema>,
    z.infer<typeof occurrencesAnswerSchema>
  >;
  [IndexesMessageType.ALL_INDEX_KEYS]: ProtocolWithReturn<
    z.infer<typeof allIndexKeysSchema>,
    z.infer<typeof keysAnswerSchema>
  >;
  [IndexesMessageType.READ_INDEX_STATE]: ProtocolWithReturn<void, IndexState>;
  [IndexesMessageType.INDEX_STATE_CHANGED]: ProtocolWithReturn<IndexState, void>;
}

export const INDEXES_SCHEMAS = {
  [IndexesMessageType.QUERY_INDEX]: {
    data: queryIndexSchema,
    returns: occurrencesAnswerSchema
  },
  [IndexesMessageType.ALL_INDEX_KEYS]: {
    data: allIndexKeysSchema,
    returns: keysAnswerSchema
  },
  [IndexesMessageType.READ_INDEX_STATE]: {
    data: nothingSchema,
    returns: indexStateSchema
  },
  [IndexesMessageType.INDEX_STATE_CHANGED]: {
    data: indexStateSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof IndexesProtocolMap, MessageSchemas>;
