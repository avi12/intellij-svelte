import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** The message of getScreenDetails. */
export const ScreensMessageType = {
  READ_SCREENS: "readScreens"
} as const;

const screenSchema = z.object({
  label: z.string(),
  left: z.int(),
  top: z.int(),
  width: z.int(),
  height: z.int(),
  availLeft: z.int(),
  availTop: z.int(),
  availWidth: z.int(),
  availHeight: z.int(),
  colorDepth: z.int(),
  devicePixelRatio: z.number(),
  isPrimary: z.boolean()
});
const screensSchema = z.object({
  screens: z.array(screenSchema),
  currentIndex: z.int().nonnegative()
});

/** Every screen, and the one the project's window is on. */
export type HostScreens = z.infer<typeof screensSchema>;

/** What each message of this area carries and what answering it returns. */
export interface ScreensProtocolMap {
  [ScreensMessageType.READ_SCREENS]: ProtocolWithReturn<void, HostScreens>;
}

export const SCREENS_SCHEMAS = {
  [ScreensMessageType.READ_SCREENS]: {
    data: nothingSchema,
    returns: screensSchema
  }
} as const satisfies Record<keyof ScreensProtocolMap, MessageSchemas>;
