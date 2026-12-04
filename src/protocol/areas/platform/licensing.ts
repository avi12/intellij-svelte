import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Marketplace licensing: the app asks for the state of the plugin's license and for the IDE's registration dialog. */
export const LicensingMessageType = {
  GET_LICENSE: "getLicense",
  REQUEST_LICENSE: "requestLicense"
} as const;

/** What the IDE's license check says of the plugin. */
export const LicenseState = {
  /** The IDE holds a license or a trial of the plugin, signed by JetBrains. */
  LICENSED: "licensed",
  /** It holds none, or one that does not verify. */
  UNLICENSED: "unlicensed",
  /** The IDE has not loaded its licenses yet: ask again later, and do not lock anything meanwhile. */
  UNKNOWN: "unknown"
} as const;

/** One of `LicenseState`'s values. */
export type LicenseState = (typeof LicenseState)[keyof typeof LicenseState];

const licenseSchema = z.object({
  state: z.enum(LicenseState),
  /** When the license ends, in milliseconds since 1970, when the IDE says. */
  expiresAt: z.number().nullable()
});

const requestSchema = z.object({ message: z.string().nullable() });

/** The license of the plugin, as `license.check()` answers. */
export type License = z.infer<typeof licenseSchema>;

/** What each message of this area carries and what answering it returns. */
export interface LicensingProtocolMap {
  [LicensingMessageType.GET_LICENSE]: ProtocolWithReturn<Record<string, never>, License>;
  [LicensingMessageType.REQUEST_LICENSE]: ProtocolWithReturn<z.infer<typeof requestSchema>, void>;
}

export const LICENSING_SCHEMAS = {
  [LicensingMessageType.GET_LICENSE]: {
    data: z.strictObject({}),
    returns: licenseSchema
  },
  [LicensingMessageType.REQUEST_LICENSE]: {
    data: requestSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof LicensingProtocolMap, MessageSchemas>;
