import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Trusted projects: whether the user lets the open project's code run, and hearing when they first do. */
export const TrustMessageType = {
  IS_PROJECT_TRUSTED: "isProjectTrusted",
  PROJECT_TRUSTED: "projectTrusted"
} as const;

/** What each message of this area carries and what answering it returns. */
export interface TrustProtocolMap {
  [TrustMessageType.IS_PROJECT_TRUSTED]: ProtocolWithReturn<void, boolean>;
  [TrustMessageType.PROJECT_TRUSTED]: ProtocolWithReturn<void, void>;
}

export const TRUST_SCHEMAS = {
  [TrustMessageType.IS_PROJECT_TRUSTED]: {
    data: nothingSchema,
    returns: z.boolean()
  },
  [TrustMessageType.PROJECT_TRUSTED]: {
    data: nothingSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof TrustProtocolMap, MessageSchemas>;
