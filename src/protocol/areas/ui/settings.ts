import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** The Apply button of a settings page: the app sends `settingsModified`; the host sends `settingsApply`. */
export const SettingsMessageType = {
  SETTINGS_MODIFIED: "settingsModified",
  SETTINGS_APPLY: "settingsApply"
} as const;

/** Whether the page shown has changes waiting for Apply. */
const modifiedSchema = z.object({ isModified: z.boolean() });

/** What each message of this area carries and what answering it returns. */
export interface SettingsProtocolMap {
  [SettingsMessageType.SETTINGS_MODIFIED]: ProtocolWithReturn<z.infer<typeof modifiedSchema>, void>;
  [SettingsMessageType.SETTINGS_APPLY]: ProtocolWithReturn<Record<string, never>, void>;
}

export const SETTINGS_SCHEMAS = {
  [SettingsMessageType.SETTINGS_MODIFIED]: {
    data: modifiedSchema,
    returns: nothingSchema
  },
  [SettingsMessageType.SETTINGS_APPLY]: {
    data: z.object({}),
    returns: nothingSchema
  }
} as const satisfies Record<keyof SettingsProtocolMap, MessageSchemas>;
