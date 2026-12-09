import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** The messages of chrome.offscreen; the host sends `offscreenMessage`. */
export const OffscreenMessageType = {
  OPEN_OFFSCREEN_DOCUMENT: "openOffscreenDocument",
  CLOSE_OFFSCREEN_DOCUMENT: "closeOffscreenDocument",
  POST_OFFSCREEN_MESSAGE: "postOffscreenMessage",
  OFFSCREEN_MESSAGE: "offscreenMessage"
} as const;

const openSchema = z.object({
  url: z.string().min(1),
  allow: z.array(z.string())
});
const openedSchema = z.object({ failure: z.string().nullable() });
const messageSchema = z.object({ message: z.json() });

/** What each message of this area carries and what answering it returns. */
export interface OffscreenProtocolMap {
  [OffscreenMessageType.OPEN_OFFSCREEN_DOCUMENT]: ProtocolWithReturn<
    z.infer<typeof openSchema>,
    z.infer<typeof openedSchema>
  >;
  [OffscreenMessageType.CLOSE_OFFSCREEN_DOCUMENT]: ProtocolWithReturn<void, void>;
  [OffscreenMessageType.POST_OFFSCREEN_MESSAGE]: ProtocolWithReturn<z.infer<typeof messageSchema>, void>;
  [OffscreenMessageType.OFFSCREEN_MESSAGE]: ProtocolWithReturn<z.infer<typeof messageSchema>, void>;
}

export const OFFSCREEN_SCHEMAS = {
  [OffscreenMessageType.OPEN_OFFSCREEN_DOCUMENT]: {
    data: openSchema,
    returns: openedSchema
  },
  [OffscreenMessageType.CLOSE_OFFSCREEN_DOCUMENT]: {
    data: nothingSchema,
    returns: nothingSchema
  },
  [OffscreenMessageType.POST_OFFSCREEN_MESSAGE]: {
    data: messageSchema,
    returns: nothingSchema
  },
  [OffscreenMessageType.OFFSCREEN_MESSAGE]: {
    data: messageSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof OffscreenProtocolMap, MessageSchemas>;
