import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/**
 * Templates: the host sends `generateTemplate` for a new project; the app sends `templateState` as the values of a
 * wizard step change and `writeTemplateFiles` for the files of a new-file wizard.
 */
export const TemplatesMessageType = {
  GENERATE_TEMPLATE: "generateTemplate",
  TEMPLATE_STATE: "templateState",
  WRITE_TEMPLATE_FILES: "writeTemplateFiles"
} as const;

const templateSchema = z.string().min(1);

/** A path relative to the folder a template writes into: no drive, no leading slash and no `..` part. */
export const templatePathSchema = z
  .string()
  .min(1)
  .refine(
    path => !/^[/\\]|^[A-Za-z]:|(?:^|[/\\])\.\.(?:[/\\]|$)/u.test(path),
    'a template file is relative to its folder, like "src/index.ts", with no leading slash, drive or ".."'
  );

const templateFilesSchema = z.array(
  z.object({
    path: templatePathSchema,
    content: z.string()
  })
);

const generateSchema = z.object({
  template: templateSchema,
  directory: z.string().min(1)
});

const generatedSchema = z.object({ files: templateFilesSchema });

const stateSchema = z.object({
  template: templateSchema,
  error: z.string().nullable()
});

const writeSchema = z.object({
  directory: z.string().min(1),
  files: templateFilesSchema
});

/** The files of a template, as the host writes them. */
export type TemplateFileList = z.infer<typeof templateFilesSchema>;

/** What each message of this area carries and what answering it returns. */
export interface TemplatesProtocolMap {
  [TemplatesMessageType.GENERATE_TEMPLATE]: ProtocolWithReturn<
    z.infer<typeof generateSchema>,
    z.infer<typeof generatedSchema>
  >;
  [TemplatesMessageType.TEMPLATE_STATE]: ProtocolWithReturn<z.infer<typeof stateSchema>, void>;
  [TemplatesMessageType.WRITE_TEMPLATE_FILES]: ProtocolWithReturn<z.infer<typeof writeSchema>, void>;
}

export const TEMPLATES_SCHEMAS = {
  [TemplatesMessageType.GENERATE_TEMPLATE]: {
    data: generateSchema,
    returns: generatedSchema
  },
  [TemplatesMessageType.TEMPLATE_STATE]: {
    data: stateSchema,
    returns: nothingSchema
  },
  [TemplatesMessageType.WRITE_TEMPLATE_FILES]: {
    data: writeSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof TemplatesProtocolMap, MessageSchemas>;
