import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { isOrderedEdit, textEditFields, UNORDERED_EDIT } from "#src/protocol/areas/editor/documents.js";
import type { TextEdit } from "#src/protocol/areas/editor/documents.js";
import { nonNegativeSchema, nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/**
 * Fixes, the shared shape of a diagnostic's fixes and of intentions: the host sends `fixCommand` once a fix with a
 * `command` has made its edits.
 */
export const FixesMessageType = {
  FIX_COMMAND: "fixCommand"
} as const;

/** One replacement a fix makes; with `path` (an absolute path) in another file, counted in that file's current text. */
const fixEditSchema = z
  .object({
    ...textEditFields,
    path: z.string().min(1).optional()
  })
  .refine(isOrderedEdit, UNORDERED_EDIT);

/** Where the caret goes once the fix is made, counted in the text after it: a selection when `end` is past `start`. */
const fixSelectionSchema = z
  .object({
    start: nonNegativeSchema,
    end: nonNegativeSchema.optional()
  })
  .refine(({ start, end = start }) => start <= end, "a selection ends at or after its start");

/** What every fix carries on the wire; a provider's `command` travels as the `commandId` the app kept it under. */
export const fixFields = {
  title: z.string().min(1),
  edits: z.array(fixEditSchema).default([]),
  selection: fixSelectionSchema.optional(),
  commandId: z.string().min(1).optional()
};

/** Whether a fix does anything: an edit or a command. */
export function isFixWithWork({ edits, commandId }: { edits: readonly unknown[]; commandId?: string | undefined }) {
  return edits.length > 0 || commandId !== undefined;
}

/** The message for a fix that neither edits nor runs anything. */
export const FIX_WITHOUT_WORK = "a fix has edits, a command or both";

/** A fix as the host gets it. */
export const fixSchema = z.object(fixFields).refine(isFixWithWork, FIX_WITHOUT_WORK);

/** The file a fix was offered in, which its `command` is given. */
export interface FixContext {
  /** The absolute path of the file. */
  readonly path: string;
}

/** One replacement a fix makes: in the file the fix was offered in, or with `path` in another one. */
export type FixEdit = TextEdit & {
  /** The absolute path of another file to edit, its offsets counted in that file's current text. */
  readonly path?: string;
};

/**
 * A fix as a provider writes it: its title in the Alt+Enter menu, the edits it makes in one undoable step (in any
 * files), where the caret or selection goes after, and a `command` run once the edits are made.
 */
export interface Fix {
  /** The entry in the Alt+Enter menu. */
  readonly title: string;
  /** The replacements, the offsets of the offered file's edits counted in the text the provider was given. */
  readonly edits?: readonly FixEdit[];
  /** Where the caret goes in the offered file after the edits, counted in the text they leave; `end` selects. */
  readonly selection?: {
    readonly start: number;
    readonly end?: number;
  };
  /** Runs in the app once the edits are made (or alone): a dialog, a request, a follow-up edit. */
  command?(context: FixContext): unknown;
}

/** A fix's `command` was chosen: the id the app kept it under, and the file it was offered in. */
const fixCommandSchema = z.object({
  commandId: z.string().min(1),
  path: z.string().min(1)
});

/** What `fixCommand` carries. */
export type FixCommandMessage = z.infer<typeof fixCommandSchema>;

/** What each message of this area carries and what answering it returns. */
export interface FixesProtocolMap {
  [FixesMessageType.FIX_COMMAND]: ProtocolWithReturn<FixCommandMessage, void>;
}

export const FIXES_SCHEMAS = {
  [FixesMessageType.FIX_COMMAND]: {
    data: fixCommandSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof FixesProtocolMap, MessageSchemas>;
