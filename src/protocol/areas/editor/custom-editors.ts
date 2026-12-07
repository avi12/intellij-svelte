import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Custom editor tabs: the host says which file a tab's surface shows, as it opens and when the file moves. */
export const CustomEditorsMessageType = {
  CUSTOM_EDITOR_FILE: "customEditorFile"
} as const;

/** What the surface of a custom editor's tab is named with, before the editor's name and the tab's number. */
const CUSTOM_EDITOR_SURFACE_PREFIX = "editor:";

/** The editor a surface (`editor:<name>:<number>`) is a tab of, or `undefined` for any other surface. */
export function customEditorOf(surface: string) {
  return surface.startsWith(CUSTOM_EDITOR_SURFACE_PREFIX)
    ? surface.slice(CUSTOM_EDITOR_SURFACE_PREFIX.length, surface.lastIndexOf(":"))
    : undefined;
}

/** The file a tab's surface shows. */
const customEditorFileSchema = z.object({
  surface: z.string().min(1),
  path: z.string().min(1)
});

/** The payload naming a tab's file. */
type CustomEditorFile = z.infer<typeof customEditorFileSchema>;

/** What each message of this area carries and what answering it returns. */
export interface CustomEditorsProtocolMap {
  [CustomEditorsMessageType.CUSTOM_EDITOR_FILE]: ProtocolWithReturn<CustomEditorFile, void>;
}

export const CUSTOM_EDITORS_SCHEMAS = {
  [CustomEditorsMessageType.CUSTOM_EDITOR_FILE]: {
    data: customEditorFileSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof CustomEditorsProtocolMap, MessageSchemas>;
