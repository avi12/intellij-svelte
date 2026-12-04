import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** The messages of chrome.runtime, chrome.management, chrome.idle and chrome.proxy. */
export const RuntimeMessageType = {} as const;

/** What each message of this area carries and what answering it returns. */
export type RuntimeProtocolMap = Record<never, never>;

export const RUNTIME_SCHEMAS = {} as const satisfies Record<keyof RuntimeProtocolMap, MessageSchemas>;
