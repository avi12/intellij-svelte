import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nonNegativeSchema, nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";
import { SearchView } from "#src/web-apis/panels/enums.js";

/** The messages of chrome.sidePanel, chrome.omnibox, chrome.search and chrome.identity. */
export const PanelsMessageType = {
  OPEN_SIDE_PANEL: "openSidePanel",
  CLOSE_SIDE_PANEL: "closeSidePanel",
  SET_SIDE_PANEL_OPTIONS: "setSidePanelOptions",
  READ_SIDE_PANEL_OPTIONS: "readSidePanelOptions",
  QUERY_SEARCH: "querySearch",
  OMNIBOX_ENTERED: "omniboxEntered",
  OMNIBOX_CANCELLED: "omniboxCancelled"
} as const;

const idSchema = z.object({ id: z.string().min(1) });
const targetSchema = idSchema.extend({ windowId: nonNegativeSchema.optional() });
const enabledSchema = z.object({ enabled: z.boolean() });
const setOptionsSchema = idSchema.extend(enabledSchema.shape);
const querySchema = z.object({
  text: z.string(),
  view: z.enum(SearchView)
});
const enteredSchema = z.object({ text: z.string() });

/** What each message of this area carries and what answering it returns. */
export interface PanelsProtocolMap {
  [PanelsMessageType.OPEN_SIDE_PANEL]: ProtocolWithReturn<z.infer<typeof targetSchema>, void>;
  [PanelsMessageType.CLOSE_SIDE_PANEL]: ProtocolWithReturn<z.infer<typeof targetSchema>, void>;
  [PanelsMessageType.SET_SIDE_PANEL_OPTIONS]: ProtocolWithReturn<z.infer<typeof setOptionsSchema>, void>;
  [PanelsMessageType.READ_SIDE_PANEL_OPTIONS]: ProtocolWithReturn<
    z.infer<typeof idSchema>,
    z.infer<typeof enabledSchema>
  >;
  [PanelsMessageType.QUERY_SEARCH]: ProtocolWithReturn<z.infer<typeof querySchema>, void>;
  [PanelsMessageType.OMNIBOX_ENTERED]: ProtocolWithReturn<z.infer<typeof enteredSchema>, void>;
  [PanelsMessageType.OMNIBOX_CANCELLED]: ProtocolWithReturn<Record<string, never>, void>;
}

export const PANELS_SCHEMAS = {
  [PanelsMessageType.OPEN_SIDE_PANEL]: {
    data: targetSchema,
    returns: nothingSchema
  },
  [PanelsMessageType.CLOSE_SIDE_PANEL]: {
    data: targetSchema,
    returns: nothingSchema
  },
  [PanelsMessageType.SET_SIDE_PANEL_OPTIONS]: {
    data: setOptionsSchema,
    returns: nothingSchema
  },
  [PanelsMessageType.READ_SIDE_PANEL_OPTIONS]: {
    data: idSchema,
    returns: enabledSchema
  },
  [PanelsMessageType.QUERY_SEARCH]: {
    data: querySchema,
    returns: nothingSchema
  },
  [PanelsMessageType.OMNIBOX_ENTERED]: {
    data: enteredSchema,
    returns: nothingSchema
  },
  [PanelsMessageType.OMNIBOX_CANCELLED]: {
    data: z.object({}),
    returns: nothingSchema
  }
} as const satisfies Record<keyof PanelsProtocolMap, MessageSchemas>;
