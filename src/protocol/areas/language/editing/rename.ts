import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { positionRequestSchema, textRangeSchema } from "#src/protocol/areas/language/document/language-document.js";
import { nonNegativeSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/**
 * Rename: the host sends `prepareRename` when the user presses Shift+F6, shows the dialog with the name that comes
 * back, and then sends `renameEdits` with the new name.
 */
export const RenameMessageType = {
  PREPARE_RENAME: "prepareRename",
  RENAME_EDITS: "renameEdits"
} as const;

/** What can be renamed at the caret: its range and the name the dialog starts with. */
export const renameTargetSchema = textRangeSchema.extend({ name: z.string().min(1) });

/** What can be renamed at the caret: its range and the name the dialog starts with. */
export type RenameTarget = z.infer<typeof renameTargetSchema>;

const renameRequestSchema = positionRequestSchema.extend({
  ...renameTargetSchema.shape,
  newName: z.string().min(1)
});

const renameEditSchema = z
  .object({
    /** The absolute path of another file; left out, the file the rename was asked in. */
    path: z.string().min(1).optional(),
    start: nonNegativeSchema,
    end: nonNegativeSchema,
    text: z.string()
  })
  .refine(({ start, end }) => start <= end, "an edit ends at or after its start");

/** One replacement a rename makes, in the renamed file or, with `path`, in another one. */
export type RenameEdit = z.infer<typeof renameEditSchema>;

/** The edits of a rename, or why the new name is refused. */
export const renameAnswerSchema = z.object({
  edits: z.array(renameEditSchema),
  error: z.string().min(1).optional()
});

/** What each message of this area carries and what answering it returns. */
export interface RenameProtocolMap {
  [RenameMessageType.PREPARE_RENAME]: ProtocolWithReturn<z.infer<typeof positionRequestSchema>, RenameTarget | null>;
  [RenameMessageType.RENAME_EDITS]: ProtocolWithReturn<
    z.infer<typeof renameRequestSchema>,
    z.infer<typeof renameAnswerSchema>
  >;
}

export const RENAME_SCHEMAS = {
  [RenameMessageType.PREPARE_RENAME]: {
    data: positionRequestSchema,
    returns: renameTargetSchema.nullable()
  },
  [RenameMessageType.RENAME_EDITS]: {
    data: renameRequestSchema,
    returns: renameAnswerSchema
  }
} as const satisfies Record<keyof RenameProtocolMap, MessageSchemas>;
