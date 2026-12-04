import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** The messages of chrome.sidePanel, chrome.omnibox, chrome.search and chrome.identity. */
export const PanelsMessageType = {} as const;

/** What each message of this area carries and what answering it returns. */
export type PanelsProtocolMap = Record<never, never>;

export const PANELS_SCHEMAS = {} as const satisfies Record<keyof PanelsProtocolMap, MessageSchemas>;
