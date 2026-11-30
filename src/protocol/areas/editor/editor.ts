import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nonNegativeSchema, nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** The editor and the project: the app sends all four. */
export const EditorMessageType = {
  OPEN_FILE: "openFile",
  READ_EDITOR: "readEditor",
  REPLACE_SELECTION: "replaceSelection",
  READ_PROJECT_INFO: "readProjectInfo",
  IS_PROJECT_ACTIVE: "isProjectActive",
  SHOW_TOOL_WINDOW: "showToolWindow"
} as const;

/** A file to open in the editor, optionally at a place in it. */
const openFileSchema = z.object({
  path: z.string().min(1),
  line: nonNegativeSchema.optional(),
  column: nonNegativeSchema.optional()
});

/** The active text editor, or nothing when none is open. */
const editorStateSchema = z
  .object({
    path: z.string().nullable(),
    text: z.string(),
    selectedText: z.string(),
    selectionStart: nonNegativeSchema,
    selectionEnd: nonNegativeSchema,
    line: nonNegativeSchema,
    column: nonNegativeSchema
  })
  .nullable();

/** The text that replaces the active editor's selection. */
const replaceSelectionSchema = z.object({ text: z.string() });

/** What the project is. */
const projectInfoSchema = z.object({
  name: z.string(),
  basePath: z.string().nullable()
});

/** The payload naming a file to open, with the line and column to put the caret on when given. */
export type OpenFile = z.infer<typeof openFileSchema>;
/** The answer about the active editor: its file, text and selection, or null with no editor open. */
export type EditorState = z.infer<typeof editorStateSchema>;
/** The payload carrying the text the selection becomes. */
type ReplaceSelection = z.infer<typeof replaceSelectionSchema>;
/** The answer about the open project: its name and where it is on disk. */
export type ProjectInfo = z.infer<typeof projectInfoSchema>;

/** What each message of this area carries and what answering it returns. */
export interface EditorProtocolMap {
  [EditorMessageType.OPEN_FILE]: ProtocolWithReturn<OpenFile, void>;
  [EditorMessageType.READ_EDITOR]: ProtocolWithReturn<void, EditorState>;
  [EditorMessageType.REPLACE_SELECTION]: ProtocolWithReturn<ReplaceSelection, void>;
  [EditorMessageType.READ_PROJECT_INFO]: ProtocolWithReturn<void, ProjectInfo>;
  [EditorMessageType.IS_PROJECT_ACTIVE]: ProtocolWithReturn<void, boolean>;
  [EditorMessageType.SHOW_TOOL_WINDOW]: ProtocolWithReturn<{ id: string }, void>;
}

export const EDITOR_SCHEMAS = {
  [EditorMessageType.OPEN_FILE]: {
    data: openFileSchema,
    returns: nothingSchema
  },
  [EditorMessageType.READ_EDITOR]: {
    data: nothingSchema,
    returns: editorStateSchema
  },
  [EditorMessageType.REPLACE_SELECTION]: {
    data: replaceSelectionSchema,
    returns: nothingSchema
  },
  [EditorMessageType.SHOW_TOOL_WINDOW]: {
    data: z.object({ id: z.string().min(1) }),
    returns: nothingSchema
  },
  [EditorMessageType.IS_PROJECT_ACTIVE]: {
    data: nothingSchema,
    returns: z.boolean()
  },
  [EditorMessageType.READ_PROJECT_INFO]: {
    data: nothingSchema,
    returns: projectInfoSchema
  }
} as const satisfies Record<keyof EditorProtocolMap, MessageSchemas>;
