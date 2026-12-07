import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

import { iconSchema } from "./language-document.ts";

/** Computed file icons: the host asks with `fileIcon` while it paints, and paints again when the answer arrives. */
export const FileIconsMessageType = {
  FILE_ICON: "fileIcon"
} as const;

const iconRequestSchema = z.object({
  provider: z.string().min(1),
  /** The absolute path of the file or folder, with forward slashes. */
  path: z.string(),
  name: z.string(),
  isDirectory: z.boolean()
});

/** The icon of the file, `null` to leave it as it is. */
export const iconAnswerSchema = z.object({ icon: iconSchema.nullable() });

/** The file or folder an icon provider's `run` is asked about. */
export type IconFile = Omit<z.infer<typeof iconRequestSchema>, "provider">;

/** What each message of this area carries and what answering it returns. */
export interface FileIconsProtocolMap {
  [FileIconsMessageType.FILE_ICON]: ProtocolWithReturn<
    z.infer<typeof iconRequestSchema>,
    z.infer<typeof iconAnswerSchema>
  >;
}

export const FILE_ICONS_SCHEMAS = {
  [FileIconsMessageType.FILE_ICON]: {
    data: iconRequestSchema,
    returns: iconAnswerSchema
  }
} as const satisfies Record<keyof FileIconsProtocolMap, MessageSchemas>;
