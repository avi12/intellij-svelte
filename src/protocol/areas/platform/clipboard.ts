import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nothingSchema, optionalTextSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** The system clipboard: the app sends all three. */
export const ClipboardMessageType = {
  READ_CLIPBOARD: "readClipboard",
  READ_CLIPBOARD_ITEMS: "readClipboardItems",
  WRITE_CLIPBOARD: "writeClipboard"
} as const;

/** What the clipboard holds, one member per format: plain text, an HTML fragment, a PNG in base64. */
const clipboardContentSchema = z.object({
  text: z.string().optional(),
  html: z.string().optional(),
  png: z.base64().optional()
});

/** The formats of the system clipboard's content. */
export type ClipboardContent = z.infer<typeof clipboardContentSchema>;

/** What each message of this area carries and what answering it returns. */
export interface ClipboardProtocolMap {
  [ClipboardMessageType.READ_CLIPBOARD]: ProtocolWithReturn<void, string | null>;
  [ClipboardMessageType.READ_CLIPBOARD_ITEMS]: ProtocolWithReturn<void, ClipboardContent>;
  [ClipboardMessageType.WRITE_CLIPBOARD]: ProtocolWithReturn<ClipboardContent, void>;
}

export const CLIPBOARD_SCHEMAS = {
  [ClipboardMessageType.READ_CLIPBOARD]: {
    data: nothingSchema,
    returns: optionalTextSchema
  },
  [ClipboardMessageType.READ_CLIPBOARD_ITEMS]: {
    data: nothingSchema,
    returns: clipboardContentSchema
  },
  [ClipboardMessageType.WRITE_CLIPBOARD]: {
    data: clipboardContentSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof ClipboardProtocolMap, MessageSchemas>;
