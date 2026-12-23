import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { Capability } from "#src/protocol/names/capability.js";
import { nonNegativeSchema, nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/**
 * Whether the project has a capability: one question and one report for all of them, each naming the one it is about.
 */
export const CapabilitiesMessageType = {
  /** The app asks whether the project has a capability now. */
  READ_CAPABILITY: "readCapability",
  /** The host tells the app that the project got or lost one. */
  CAPABILITY_CHANGED: "capabilityChanged"
} as const;

const capabilitySchema = z.object({ capability: z.enum(Capability) });
const capabilityStateSchema = capabilitySchema.extend({
  isAvailable: z.boolean(),
  /**
   * Grows with each change. The answer to `readCapability` and a `capabilityChanged` can pass each other on their way,
   * so the app keeps the state with the higher number.
   */
  revision: nonNegativeSchema
});

/** Whether the project has a capability, and which of its changes says so. */
export type CapabilityState = z.infer<typeof capabilityStateSchema>;

/** What each message of this area carries and what answering it returns. */
export interface CapabilitiesProtocolMap {
  [CapabilitiesMessageType.READ_CAPABILITY]: ProtocolWithReturn<z.infer<typeof capabilitySchema>, CapabilityState>;
  [CapabilitiesMessageType.CAPABILITY_CHANGED]: ProtocolWithReturn<CapabilityState, void>;
}

export const CAPABILITIES_SCHEMAS = {
  [CapabilitiesMessageType.READ_CAPABILITY]: {
    data: capabilitySchema,
    returns: capabilityStateSchema
  },
  [CapabilitiesMessageType.CAPABILITY_CHANGED]: {
    data: capabilityStateSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof CapabilitiesProtocolMap, MessageSchemas>;
