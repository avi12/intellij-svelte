import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** The messages of chrome.bookmarks, chrome.history and chrome.sessions. */
export const BookmarksMessageType = {} as const;

/** What each message of this area carries and what answering it returns. */
export type BookmarksProtocolMap = Record<never, never>;

export const BOOKMARKS_SCHEMAS = {} as const satisfies Record<keyof BookmarksProtocolMap, MessageSchemas>;
