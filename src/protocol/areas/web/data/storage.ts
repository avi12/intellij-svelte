import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** The messages of chrome.storage, navigator.credentials and chrome.alarms. */
export const StorageMessageType = {} as const;

/** What each message of this area carries and what answering it returns. */
export type StorageProtocolMap = Record<never, never>;

export const STORAGE_SCHEMAS = {} as const satisfies Record<keyof StorageProtocolMap, MessageSchemas>;
