import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nothingSchema, optionalTextSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** The system clipboard: the app sends both. */
export const ClipboardMessageType = {
  READ_CLIPBOARD: "readClipboard",
  WRITE_CLIPBOARD: "writeClipboard"
} as const;

const clipboardTextSchema = z.object({ text: z.string() });

/** The payload carrying text for the system clipboard. */
type ClipboardText = z.infer<typeof clipboardTextSchema>;

/** What each message of this area carries and what answering it returns. */
export interface ClipboardProtocolMap {
  [ClipboardMessageType.READ_CLIPBOARD]: ProtocolWithReturn<void, string | null>;
  [ClipboardMessageType.WRITE_CLIPBOARD]: ProtocolWithReturn<ClipboardText, void>;
}

export const CLIPBOARD_SCHEMAS = {
  [ClipboardMessageType.READ_CLIPBOARD]: {
    data: nothingSchema,
    returns: optionalTextSchema
  },
  [ClipboardMessageType.WRITE_CLIPBOARD]: {
    data: clipboardTextSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof ClipboardProtocolMap, MessageSchemas>;
