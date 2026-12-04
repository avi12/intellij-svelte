import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** The messages of chrome.tabs and chrome.windows. */
export const TabsMessageType = {} as const;

/** What each message of this area carries and what answering it returns. */
export type TabsProtocolMap = Record<never, never>;

export const TABS_SCHEMAS = {} as const satisfies Record<keyof TabsProtocolMap, MessageSchemas>;
