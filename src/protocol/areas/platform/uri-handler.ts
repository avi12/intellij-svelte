import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";
import { nothingSchema } from "#src/protocol/schemas/message-schemas.js";

/** Links: the host sends `handleUri` when the IDE opens a `jetbrains://<ide>/<plugin id>/...` link of the plugin. */
export const UriHandlerMessageType = {
  HANDLE_URI: "handleUri"
} as const;

const handleUriSchema = z.object({
  /** The whole link as the IDE received it, such as `jetbrains://webstorm/com.example.todo/open?id=7`. */
  url: z.string().min(1)
});

/** What each message of this area carries and what answering it returns. */
export interface UriHandlerProtocolMap {
  [UriHandlerMessageType.HANDLE_URI]: ProtocolWithReturn<z.infer<typeof handleUriSchema>, null>;
}

export const URI_HANDLER_SCHEMAS = {
  [UriHandlerMessageType.HANDLE_URI]: {
    data: handleUriSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof UriHandlerProtocolMap, MessageSchemas>;
