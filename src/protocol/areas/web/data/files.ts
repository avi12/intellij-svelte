import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** The IDE's file chooser and the state of its window: the host sends `windowStateChanged`; the app sends the rest. */
export const FilesMessageType = {
  CHOOSE_FILES: "chooseFiles",
  READ_WINDOW_STATE: "readWindowState",
  WINDOW_STATE_CHANGED: "windowStateChanged"
} as const;

/** Which dialog `chooseFiles` shows. */
export const ChooserMode = {
  OPEN: "open",
  SAVE: "save",
  DIRECTORY: "directory"
} as const;

const chooseFilesSchema = z.object({
  mode: z.enum(ChooserMode),
  isMultiple: z.boolean(),
  extensions: z.array(z.string().min(1)),
  showHiddenFiles: z.boolean(),
  title: z.string().optional(),
  description: z.string().optional(),
  startPath: z.string().optional(),
  suggestedName: z.string().optional()
});

/** The IDE has the keyboard focus, and the project's window is not minimized. */
const windowStateSchema = z.object({
  isFocused: z.boolean(),
  isVisible: z.boolean()
});

/** The payload that shows a file chooser. */
export type ChooseFiles = z.infer<typeof chooseFilesSchema>;
/** The state of the IDE's window. */
export type WindowState = z.infer<typeof windowStateSchema>;

/** What each message of this area carries and what answering it returns. */
export interface FilesProtocolMap {
  [FilesMessageType.CHOOSE_FILES]: ProtocolWithReturn<ChooseFiles, string[]>;
  [FilesMessageType.READ_WINDOW_STATE]: ProtocolWithReturn<void, WindowState>;
  [FilesMessageType.WINDOW_STATE_CHANGED]: ProtocolWithReturn<WindowState, void>;
}

export const FILES_SCHEMAS = {
  [FilesMessageType.CHOOSE_FILES]: {
    data: chooseFilesSchema,
    returns: z.array(z.string())
  },
  [FilesMessageType.READ_WINDOW_STATE]: {
    data: nothingSchema,
    returns: windowStateSchema
  },
  [FilesMessageType.WINDOW_STATE_CHANGED]: {
    data: windowStateSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof FilesProtocolMap, MessageSchemas>;
