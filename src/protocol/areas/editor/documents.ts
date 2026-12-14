import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nonNegativeSchema, nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/**
 * Any file's text, open in an editor or not: the app sends the first four;
 * the host sends `documentChanged` and `editorClosed` while it was told to watch.
 */
export const DocumentsMessageType = {
  READ_DOCUMENT: "readDocument",
  APPLY_EDITS: "applyEdits",
  SCROLL_TO: "scrollTo",
  WATCH_DOCUMENTS: "watchDocuments",
  DOCUMENT_CHANGED: "documentChanged",
  EDITOR_CLOSED: "editorClosed"
} as const;

const pathSchema = z.string().min(1);

/** The file a message is about, by its absolute path. */
const documentPathSchema = z.object({ path: pathSchema });

/** A file's text as the IDE holds it (unsaved changes included), or nothing when the file has no text. */
const documentSchema = z
  .object({
    text: z.string(),
    version: nonNegativeSchema,
    /** The id of the IDE's language for the file, in lower case (`markdown`, `typescript`, `text`): the same one a language provider is given. */
    languageId: z.string()
  })
  .nullable();

/** The members of one replacement; offsets count UTF-16 code units, as a JavaScript string's indexes do. */
export const textEditFields = {
  start: nonNegativeSchema,
  end: nonNegativeSchema,
  text: z.string()
};

/** Whether an edit's range is the right way round, for every schema built on `textEditFields`. */
export function isOrderedEdit({ start, end }: { start: number; end: number }) {
  return start <= end;
}

/** The message for an edit that ends before its start. */
export const UNORDERED_EDIT = "an edit ends at or after its start";

/** One replacement, its range the right way round. */
export const textEditSchema = z.object(textEditFields).refine(isOrderedEdit, UNORDERED_EDIT);

/** Replacements of one file, every offset counted in the text before any of them. */
const applyEditsSchema = z.object({
  path: pathSchema,
  edits: z.array(textEditSchema),
  commandName: z.string().min(1).optional(),
  version: nonNegativeSchema.optional()
});

/** The version the document has once the edits are in. */
const editedSchema = z.object({ version: nonNegativeSchema });

/**
 * A place in a file to bring into view; line and column count from zero. `block` is as in `scrollIntoView`: the line
 * in the middle of the editor (the default), `"start"` near its top, or `"nearest"`, which scrolls only as far as it
 * takes to show it.
 */
const scrollToSchema = z.object({
  path: pathSchema,
  line: nonNegativeSchema,
  column: nonNegativeSchema.optional(),
  block: z.enum(["start", "center", "nearest"]).optional()
});

/** Whether the host reports document changes and closed editors. */
const watchDocumentsSchema = z.object({ isWatching: z.boolean() });

/** A document whose text changed, and the version it has now. */
const documentChangeSchema = z.object({
  path: pathSchema,
  version: nonNegativeSchema
});

/** The payload naming one file. */
type DocumentPath = z.infer<typeof documentPathSchema>;
/** The answer about a file: its text, the version that text has, and the IDE's name for its language. */
export type DocumentText = z.infer<typeof documentSchema>;
/** One replacement of `applyEdits`: the range it replaces, and the text that goes there. */
export type TextEdit = z.infer<typeof textEditSchema>;
/** What `applyEdits` takes; with `version`, the edits are refused when the document has moved on from it. */
export type ApplyEdits = z.infer<typeof applyEditsSchema>;
/** The answer to `applyEdits`. */
type Edited = z.infer<typeof editedSchema>;
/** What `scrollTo` takes. */
export type ScrollTarget = z.infer<typeof scrollToSchema>;
/** The payload switching the host's reports on or off. */
type WatchDocuments = z.infer<typeof watchDocumentsSchema>;
/** What `onDocumentChanged` hears. */
export type DocumentChange = z.infer<typeof documentChangeSchema>;
/** What `onEditorClosed` hears: the file whose editor closed. */
export type ClosedEditor = DocumentPath;

/** What each message of this area carries and what answering it returns. */
export interface DocumentsProtocolMap {
  [DocumentsMessageType.READ_DOCUMENT]: ProtocolWithReturn<DocumentPath, DocumentText>;
  [DocumentsMessageType.APPLY_EDITS]: ProtocolWithReturn<ApplyEdits, Edited>;
  [DocumentsMessageType.SCROLL_TO]: ProtocolWithReturn<ScrollTarget, void>;
  [DocumentsMessageType.WATCH_DOCUMENTS]: ProtocolWithReturn<WatchDocuments, void>;
  [DocumentsMessageType.DOCUMENT_CHANGED]: ProtocolWithReturn<DocumentChange, void>;
  [DocumentsMessageType.EDITOR_CLOSED]: ProtocolWithReturn<ClosedEditor, void>;
}

export const DOCUMENTS_SCHEMAS = {
  [DocumentsMessageType.READ_DOCUMENT]: {
    data: documentPathSchema,
    returns: documentSchema
  },
  [DocumentsMessageType.APPLY_EDITS]: {
    data: applyEditsSchema,
    returns: editedSchema
  },
  [DocumentsMessageType.SCROLL_TO]: {
    data: scrollToSchema,
    returns: nothingSchema
  },
  [DocumentsMessageType.WATCH_DOCUMENTS]: {
    data: watchDocumentsSchema,
    returns: nothingSchema
  },
  [DocumentsMessageType.DOCUMENT_CHANGED]: {
    data: documentChangeSchema,
    returns: nothingSchema
  },
  [DocumentsMessageType.EDITOR_CLOSED]: {
    data: documentPathSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof DocumentsProtocolMap, MessageSchemas>;
