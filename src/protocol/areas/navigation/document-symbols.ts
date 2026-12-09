import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import {
  documentRequestSchema,
  iconSchema,
  textRangeSchema
} from "#src/protocol/areas/language/document/language-document.js";
import type { IconSource, TextRange } from "#src/protocol/areas/language/document/language-document.js";
import { nonNegativeSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Structure: the host sends `documentSymbols` for the structure view and breadcrumbs of a covered file. */
export const DocumentSymbolsMessageType = {
  DOCUMENT_SYMBOLS: "documentSymbols"
} as const;

/**
 * A part of a document that has a name (a heading, a block, a function) and the parts inside it. `start..end`
 * is the whole part, which breadcrumbs follow the caret by; `nameStart` is where navigating to it puts the caret.
 */
export type DocumentSymbol = TextRange & {
  readonly name: string;
  readonly detail?: string | undefined;
  readonly icon?: IconSource | undefined;
  /** Left out, `start`. */
  readonly nameStart?: number | undefined;
  readonly children?: readonly DocumentSymbol[] | undefined;
};

const documentSymbolSchema: z.ZodType<DocumentSymbol, DocumentSymbol> = textRangeSchema.extend({
  name: z.string().min(1),
  detail: z.string().optional(),
  icon: iconSchema.optional(),
  nameStart: nonNegativeSchema.optional(),
  get children() {
    return z.array(documentSymbolSchema).readonly().optional();
  }
});

/** The outline of a document: its top-level symbols, in the order they are listed. */
export const documentSymbolsSchema = z.array(documentSymbolSchema);

/** What each message of this area carries and what answering it returns. */
export interface DocumentSymbolsProtocolMap {
  [DocumentSymbolsMessageType.DOCUMENT_SYMBOLS]: ProtocolWithReturn<
    z.infer<typeof documentRequestSchema>,
    z.infer<typeof documentSymbolsSchema>
  >;
}

export const DOCUMENT_SYMBOLS_SCHEMAS = {
  [DocumentSymbolsMessageType.DOCUMENT_SYMBOLS]: {
    data: documentRequestSchema,
    returns: documentSymbolsSchema
  }
} as const satisfies Record<keyof DocumentSymbolsProtocolMap, MessageSchemas>;
