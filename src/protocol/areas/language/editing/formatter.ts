import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { documentRequestSchema, textRangeSchema } from "#src/protocol/areas/language/document/language-document.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/**
 * What the host asks of a formatter, named after the function of the entrypoint that answers: the whole file, a
 * selection, or the imports.
 */
export const FormatAction = {
  DOCUMENT: "run",
  SELECTION: "formatRange",
  IMPORTS: "optimizeImports"
} as const;

/** Formatting: the host sends `formatDocument` on Reformat Code or Optimize Imports in a file a formatter covers. */
export const FormatterMessageType = {
  FORMAT_DOCUMENT: "formatDocument"
} as const;

const columnsSchema = z.number().int().positive();

const formatRequestSchema = documentRequestSchema.extend({
  tabWidth: columnsSchema,
  useTabs: z.boolean(),
  printWidth: columnsSchema,
  action: z.enum(FormatAction),
  /** The selection, with the selection action only. */
  range: textRangeSchema.optional()
});

/** The text after formatting (the whole file's, or the selection's), or nothing to leave it as it is. */
export const formattedSchema = z.string().nullable();

/** The IDE's code style for a file, in the words of Prettier's options. */
export type FormatStyle = Pick<z.infer<typeof formatRequestSchema>, "tabWidth" | "useTabs" | "printWidth">;

/** What each message of this area carries and what answering it returns. */
export interface FormatterProtocolMap {
  [FormatterMessageType.FORMAT_DOCUMENT]: ProtocolWithReturn<z.infer<typeof formatRequestSchema>, string | null>;
}

export const FORMATTER_SCHEMAS = {
  [FormatterMessageType.FORMAT_DOCUMENT]: {
    data: formatRequestSchema,
    returns: formattedSchema
  }
} as const satisfies Record<keyof FormatterProtocolMap, MessageSchemas>;
