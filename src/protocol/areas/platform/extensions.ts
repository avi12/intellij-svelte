import { z } from "zod";

import type { Json } from "#src/messaging/json.js";
import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";
import { nothingSchema } from "#src/protocol/schemas/message-schemas.js";

/** Extension shims: a generated Kotlin class forwards a call of the platform to the extension in the app. */
export const ExtensionsMessageType = {
  EXTENSION_CALL: "extensionCall",
  EXTENSION_NOTIFY: "extensionNotify"
} as const;

/** A call of the platform: which extension, which of its methods, and the arguments (values, or handles of IDE objects). */
const extensionCallSchema = z.object({
  extensionId: z.string(),
  method: z.string(),
  args: z.array(z.json()),
  /** Set when the IDE waits for the answer: bridge calls that carry it run on the waiting thread. */
  invocationId: z.int().nonnegative().optional()
});

/** A call of the platform to an extension of the app. */
export type ExtensionCall = z.infer<typeof extensionCallSchema>;

/** What each message of this area carries and what answering it returns; the answer is checked against the method's shape. */
export interface ExtensionsProtocolMap {
  [ExtensionsMessageType.EXTENSION_CALL]: ProtocolWithReturn<ExtensionCall, Json>;
  [ExtensionsMessageType.EXTENSION_NOTIFY]: ProtocolWithReturn<ExtensionCall, void>;
}

export const EXTENSIONS_SCHEMAS = {
  [ExtensionsMessageType.EXTENSION_CALL]: {
    data: extensionCallSchema,
    returns: z.json()
  },
  [ExtensionsMessageType.EXTENSION_NOTIFY]: {
    data: extensionCallSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof ExtensionsProtocolMap, MessageSchemas>;
