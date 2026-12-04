import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** The messages of chrome.downloads. */
export const DownloadsMessageType = {} as const;

/** What each message of this area carries and what answering it returns. */
export type DownloadsProtocolMap = Record<never, never>;

export const DOWNLOADS_SCHEMAS = {} as const satisfies Record<keyof DownloadsProtocolMap, MessageSchemas>;
