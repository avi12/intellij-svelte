import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nothingSchema, optionalTextSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** The IDE's property store: the app sends `read` and `write`; the host sends `propertyChanged`. */
export const PropertiesMessageType = {
  READ_PROPERTY: "readProperty",
  WRITE_PROPERTY: "writeProperty",
  PROPERTY_CHANGED: "propertyChanged"
} as const;

/** A named string kept in the IDE's own property store, for the project or for every project. */
const propertyKeySchema = z.object({
  key: z.string().min(1),
  isGlobal: z.boolean().default(false),
  /** Kept where the IDE's Settings Sync carries it to the user's other machines. */
  isRoaming: z.boolean().default(false)
});
const propertyValueSchema = propertyKeySchema.extend({ value: z.string() });

/** Another open project wrote a value of the store every project shares. */
const propertyChangeSchema = z.object({
  key: z.string().min(1),
  value: z.string()
});
type PropertyChange = z.infer<typeof propertyChangeSchema>;

/** The payload naming a stored property as a caller writes it; the project's store unless `isGlobal`. */
export type PropertyKey = z.input<typeof propertyKeySchema>;
/** The payload that stores a property: its key and the string kept under it. */
export type PropertyValue = z.input<typeof propertyValueSchema>;

/** What each message of this area carries and what answering it returns. */
export interface PropertiesProtocolMap {
  [PropertiesMessageType.READ_PROPERTY]: ProtocolWithReturn<PropertyKey, string | null>;
  [PropertiesMessageType.WRITE_PROPERTY]: ProtocolWithReturn<PropertyValue, void>;
  [PropertiesMessageType.PROPERTY_CHANGED]: ProtocolWithReturn<PropertyChange, void>;
}

export const PROPERTIES_SCHEMAS = {
  [PropertiesMessageType.READ_PROPERTY]: {
    data: propertyKeySchema,
    returns: optionalTextSchema
  },
  [PropertiesMessageType.WRITE_PROPERTY]: {
    data: propertyValueSchema,
    returns: nothingSchema
  },
  [PropertiesMessageType.PROPERTY_CHANGED]: {
    data: propertyChangeSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof PropertiesProtocolMap, MessageSchemas>;
