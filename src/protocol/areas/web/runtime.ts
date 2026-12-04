import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nonNegativeSchema, nothingSchema, optionalTextSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";
import { ProxyMode, ProxyScheme, UserIdleState } from "#src/web-apis/runtime/enums.js";

/** The messages of chrome.runtime, chrome.management, IdleDetector and chrome.proxy. */
export const RuntimeMessageType = {
  OPEN_OPTIONS_PAGE: "openOptionsPage",
  WATCH_IDLE: "watchIdle",
  IDLE_STATE_CHANGED: "idleStateChanged",
  READ_PROXY: "readProxy"
} as const;

const watchIdleSchema = z.object({
  watchId: nonNegativeSchema,
  threshold: nonNegativeSchema.nullable()
});
const idleStateSchema = z.object({
  watchId: nonNegativeSchema,
  state: z.enum(UserIdleState)
});

const proxySchema = z.object({
  mode: z.enum(ProxyMode),
  pacUrl: optionalTextSchema,
  server: z
    .object({
      scheme: z.enum(ProxyScheme),
      host: z.string(),
      port: nonNegativeSchema,
      bypassList: z.array(z.string())
    })
    .nullable()
});

/** The payload that starts (with a threshold in milliseconds) or stops (`null`) one detector's reports. */
export type WatchIdle = z.infer<typeof watchIdleSchema>;
/** The user left, or came back. */
type IdleStateChange = z.infer<typeof idleStateSchema>;
/** The IDE's proxy setting as the host reports it. */
export type HostProxy = z.infer<typeof proxySchema>;

/** What each message of this area carries and what answering it returns. */
export interface RuntimeProtocolMap {
  [RuntimeMessageType.OPEN_OPTIONS_PAGE]: ProtocolWithReturn<void, boolean>;
  [RuntimeMessageType.WATCH_IDLE]: ProtocolWithReturn<WatchIdle, void>;
  [RuntimeMessageType.IDLE_STATE_CHANGED]: ProtocolWithReturn<IdleStateChange, void>;
  [RuntimeMessageType.READ_PROXY]: ProtocolWithReturn<void, HostProxy>;
}

export const RUNTIME_SCHEMAS = {
  [RuntimeMessageType.OPEN_OPTIONS_PAGE]: {
    data: nothingSchema,
    returns: z.boolean()
  },
  [RuntimeMessageType.WATCH_IDLE]: {
    data: watchIdleSchema,
    returns: nothingSchema
  },
  [RuntimeMessageType.IDLE_STATE_CHANGED]: {
    data: idleStateSchema,
    returns: nothingSchema
  },
  [RuntimeMessageType.READ_PROXY]: {
    data: nothingSchema,
    returns: proxySchema
  }
} as const satisfies Record<keyof RuntimeProtocolMap, MessageSchemas>;
