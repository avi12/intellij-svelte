import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { textEditSchema } from "#src/protocol/areas/editor/documents.js";
import {
  documentRequestSchema,
  positionRequestSchema,
  textRangeSchema
} from "#src/protocol/areas/language/document/language-document.js";
import type { LanguageDocument } from "#src/protocol/areas/language/document/language-document.js";
import { nonNegativeSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/**
 * Editor actions: the host asks `editorRanges` once per document version (Extend Selection and Move Statement read
 * what has arrived, never waiting), and sends `editorAction` after the IDE's own Join Lines, Complete Current
 * Statement or Paste, making its edits only if the document is still the one that was sent.
 */
export const EditorActionsMessageType = {
  EDITOR_RANGES: "editorRanges",
  EDITOR_ACTION: "editorAction"
} as const;

/** The actions the host asks about after the IDE's own: one `editorAction` message, told apart by `action`. */
export const EditorAction = {
  JOIN_LINES: "joinLines",
  SMART_ENTER: "smartEnter",
  PASTE: "paste"
} as const;

/** One of `EditorAction`'s values. */
export type EditorAction = (typeof EditorAction)[keyof typeof EditorAction];

/** The ranges of a document the host reads without asking: what Extend Selection grows through, and the statements. */
export const editorRangesSchema = z.object({
  selection: z.array(textRangeSchema).default([]),
  statements: z.array(textRangeSchema).default([])
});

const editorActionRequestSchema = positionRequestSchema.extend({
  action: z.enum(EditorAction),
  /** What was pasted, as it is in the document now (paste only); `text` stays the whole document. */
  pasted: z.string().optional(),
  /** Where the pasted text starts (paste only); `offset` is where it ends. */
  start: nonNegativeSchema.optional()
});

/** The edits to make, offsets counted in the `text` that was sent, and where the caret goes after them. */
export const editorActionAnswerSchema = z.object({
  edits: z.array(textEditSchema).default([]),
  caret: nonNegativeSchema.optional()
});

/** What an editor action returns: the edits, and where the caret goes once they are in. */
export type EditorActionAnswer = z.input<typeof editorActionAnswerSchema>;

/** What `joinLines` and `smartEnter` are given: the document after the IDE's own action, and the caret. */
export type EditorActionEvent = LanguageDocument & { readonly offset: number };

/** What `paste` is given: the document with the pasted text in, that text, and where it starts and ends. */
export type PasteEvent = EditorActionEvent & {
  readonly pasted: string;
  readonly start: number;
};

/** What each message of this area carries and what answering it returns. */
export interface EditorActionsProtocolMap {
  [EditorActionsMessageType.EDITOR_RANGES]: ProtocolWithReturn<
    z.infer<typeof documentRequestSchema>,
    z.infer<typeof editorRangesSchema>
  >;
  [EditorActionsMessageType.EDITOR_ACTION]: ProtocolWithReturn<
    z.infer<typeof editorActionRequestSchema>,
    z.infer<typeof editorActionAnswerSchema>
  >;
}

export const EDITOR_ACTIONS_SCHEMAS = {
  [EditorActionsMessageType.EDITOR_RANGES]: {
    data: documentRequestSchema,
    returns: editorRangesSchema
  },
  [EditorActionsMessageType.EDITOR_ACTION]: {
    data: editorActionRequestSchema,
    returns: editorActionAnswerSchema
  }
} as const satisfies Record<keyof EditorActionsProtocolMap, MessageSchemas>;
