import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** The messages of chrome.commands, chrome.contextMenus and chrome.action. */
export const CommandsMessageType = {} as const;

/** What each message of this area carries and what answering it returns. */
export type CommandsProtocolMap = Record<never, never>;

export const COMMANDS_SCHEMAS = {} as const satisfies Record<keyof CommandsProtocolMap, MessageSchemas>;
