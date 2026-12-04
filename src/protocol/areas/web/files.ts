import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** The messages of the file system pickers, FileSystemObserver and the other drop-in web globals. */
export const FilesMessageType = {} as const;

/** What each message of this area carries and what answering it returns. */
export type FilesProtocolMap = Record<never, never>;

export const FILES_SCHEMAS = {} as const satisfies Record<keyof FilesProtocolMap, MessageSchemas>;
