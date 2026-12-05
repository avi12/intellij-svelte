import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nothingSchema, optionalTextSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** The message of navigator.setAppBadge. */
export const BadgeMessageType = {
  SET_APP_BADGE: "setAppBadge"
} as const;

const badgeSchema = z.object({ text: optionalTextSchema });

/** The text on the IDE's icon; `null` takes it away. */
type AppBadge = z.infer<typeof badgeSchema>;

/** What each message of this area carries and what answering it returns. */
export interface BadgeProtocolMap {
  [BadgeMessageType.SET_APP_BADGE]: ProtocolWithReturn<AppBadge, void>;
}

export const BADGE_SCHEMAS = {
  [BadgeMessageType.SET_APP_BADGE]: {
    data: badgeSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof BadgeProtocolMap, MessageSchemas>;
