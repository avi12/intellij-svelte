import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nonNegativeSchema, nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/**
 * The reflective bridge: the app sends `bridgeCall`, `bridgeBatch`, `bridgeCancel`, `bridgeRelease`,
 * `bridgeSubscribe` and `bridgeUnsubscribe`; the host sends `bridgeEvent` for each call of a subscribed listener, and
 * `bridgeCallback` when it calls an interface the app implements, which it waits for.
 */
export const BridgeMessageType = {
  BRIDGE_CALL: "bridgeCall",
  BRIDGE_BATCH: "bridgeBatch",
  BRIDGE_CANCEL: "bridgeCancel",
  BRIDGE_RELEASE: "bridgeRelease",
  BRIDGE_SUBSCRIBE: "bridgeSubscribe",
  BRIDGE_UNSUBSCRIBE: "bridgeUnsubscribe",
  BRIDGE_EVENT: "bridgeEvent",
  BRIDGE_CALLBACK: "bridgeCallback"
} as const;

/** What one call does: `root` hands out the project or the application, `new` calls a constructor. */
const CallKind = {
  ROOT: "root",
  STATIC: "static",
  METHOD: "method",
  NEW: "new",
  GET_FIELD: "getField",
  SET_FIELD: "setField"
} as const;

/** The thread a call runs on; one of the IntelliJ Platform's own threading models. */
export const ThreadDirective = {
  EDT: "edt",
  READ_ACTION: "readAction",
  WRITE_COMMAND: "writeCommand",
  BACKGROUND: "background"
} as const;

/** One of `ThreadDirective`'s values. */
export type ThreadDirective = (typeof ThreadDirective)[keyof typeof ThreadDirective];

/** Where a listener topic lives: on the project's message bus or the application's. */
export const TopicScope = {
  PROJECT: "project",
  APPLICATION: "application"
} as const;

/**
 * The keys that mark a value that is not plain JSON: `$handle` an object kept in the host, `$ref` the result of
 * an earlier call of the same batch, `$enum` an enum constant by name, `$map` the entries of a map, `$callback` an
 * interface the app implements.
 */
export const ValueTag = {
  HANDLE: "$handle",
  REF: "$ref",
  ENUM: "$enum",
  MAP: "$map",
  CALLBACK: "$callback",
  CLASS: "class"
} as const;

const valueSchema = z.json();

/** A value of a call: JSON, or an object the keys of `ValueTag` mark. */
export type BridgeValue = z.infer<typeof valueSchema>;

/** One call: a constructor, a static or instance method, a field, or a root; `descriptor` is the exact JVM one. */
const callSchema = z.object({
  kind: z.enum(CallKind),
  class: z.string().min(1).optional(),
  target: valueSchema.optional(),
  member: z.string().min(1).optional(),
  descriptor: z.string().min(1).optional(),
  args: z.array(valueSchema).optional(),
  thread: z.enum(ThreadDirective).optional(),
  /** Whether the result is answered (default) or only kept for later calls of the batch to reference. */
  isKept: z.boolean().optional()
});

const callIdSchema = z.object({ callId: nonNegativeSchema });

/** `invocationId`: the platform's call the request is made while answering, when there is one. */
const requestSchema = callIdSchema.extend({ invocationId: nonNegativeSchema.optional() });
const callRequestSchema = requestSchema.extend({ call: callSchema });
const batchRequestSchema = requestSchema.extend({ calls: z.array(callSchema).min(1) });
const resultSchema = z.object({ value: valueSchema });
const batchResultSchema = z.object({ values: z.array(valueSchema) });
const releaseSchema = z.object({ handles: z.array(nonNegativeSchema) });

const subscriptionIdSchema = z.object({ subscriptionId: nonNegativeSchema });
const subscribeSchema = subscriptionIdSchema.extend({
  topicClass: z.string().min(1),
  topicField: z.string().min(1),
  listenerClass: z.string().min(1),
  scope: z.enum(TopicScope)
});
const eventSchema = subscriptionIdSchema.extend({
  method: z.string(),
  args: z.array(valueSchema)
});

const callbackSchema = z.object({
  callbackId: nonNegativeSchema,
  method: z.string(),
  args: z.array(valueSchema),
  /** Bridge calls that carry it run on the thread that waits for this answer. */
  invocationId: nonNegativeSchema.optional()
});

/** One call of an interface the app implements, which the host waits for. */
export type BridgeCallback = z.infer<typeof callbackSchema>;
/** The payload of one call: an id to cancel it by, and the call. */
export type BridgeCallRequest = z.infer<typeof callRequestSchema>;
/** One call of a request, or of a batch. */
export type BridgeCall = z.infer<typeof callSchema>;
/** The payload of a batch: the calls run in order, and later ones may reference earlier results by `$ref`. */
export type BridgeBatchRequest = z.infer<typeof batchRequestSchema>;
/** What a call answers with. */
export type BridgeResult = z.infer<typeof resultSchema>;
/** What a batch answers with: one value per call, `null` where the call was not kept. */
export type BridgeBatchResult = z.infer<typeof batchResultSchema>;
/** The payload that cancels a call or a batch by its id. */
type BridgeCancel = z.infer<typeof callIdSchema>;
/** The payload that lets go of handles. */
type BridgeRelease = z.infer<typeof releaseSchema>;
/** The payload that listens to a topic of a message bus. */
export type BridgeSubscribe = z.infer<typeof subscribeSchema>;
/** The payload that stops a subscription. */
type BridgeUnsubscribe = z.infer<typeof subscriptionIdSchema>;
/** One call of a subscribed listener, with a snapshot of its arguments. */
export type BridgeEvent = z.infer<typeof eventSchema>;

/** What each message of this area carries and what answering it returns. */
export interface BridgeProtocolMap {
  [BridgeMessageType.BRIDGE_CALL]: ProtocolWithReturn<BridgeCallRequest, BridgeResult>;
  [BridgeMessageType.BRIDGE_BATCH]: ProtocolWithReturn<BridgeBatchRequest, BridgeBatchResult>;
  [BridgeMessageType.BRIDGE_CANCEL]: ProtocolWithReturn<BridgeCancel, void>;
  [BridgeMessageType.BRIDGE_RELEASE]: ProtocolWithReturn<BridgeRelease, void>;
  [BridgeMessageType.BRIDGE_SUBSCRIBE]: ProtocolWithReturn<BridgeSubscribe, void>;
  [BridgeMessageType.BRIDGE_UNSUBSCRIBE]: ProtocolWithReturn<BridgeUnsubscribe, void>;
  [BridgeMessageType.BRIDGE_EVENT]: ProtocolWithReturn<BridgeEvent, void>;
  [BridgeMessageType.BRIDGE_CALLBACK]: ProtocolWithReturn<BridgeCallback, BridgeResult>;
}

export const BRIDGE_SCHEMAS = {
  [BridgeMessageType.BRIDGE_CALL]: {
    data: callRequestSchema,
    returns: resultSchema
  },
  [BridgeMessageType.BRIDGE_BATCH]: {
    data: batchRequestSchema,
    returns: batchResultSchema
  },
  [BridgeMessageType.BRIDGE_CANCEL]: {
    data: callIdSchema,
    returns: nothingSchema
  },
  [BridgeMessageType.BRIDGE_RELEASE]: {
    data: releaseSchema,
    returns: nothingSchema
  },
  [BridgeMessageType.BRIDGE_SUBSCRIBE]: {
    data: subscribeSchema,
    returns: nothingSchema
  },
  [BridgeMessageType.BRIDGE_UNSUBSCRIBE]: {
    data: subscriptionIdSchema,
    returns: nothingSchema
  },
  [BridgeMessageType.BRIDGE_EVENT]: {
    data: eventSchema,
    returns: nothingSchema
  },
  [BridgeMessageType.BRIDGE_CALLBACK]: {
    data: callbackSchema,
    returns: resultSchema
  }
} as const satisfies Record<keyof BridgeProtocolMap, MessageSchemas>;
