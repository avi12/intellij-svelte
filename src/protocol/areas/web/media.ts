import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** The messages of navigator.mediaDevices and chrome.tts. */
export const MediaMessageType = {} as const;

/** What each message of this area carries and what answering it returns. */
export type MediaProtocolMap = Record<never, never>;

export const MEDIA_SCHEMAS = {} as const satisfies Record<keyof MediaProtocolMap, MessageSchemas>;
