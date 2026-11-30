import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** The status bar: the app sends the first three; the host sends `statusBarWidgetClicked`. */
export const StatusBarMessageType = {
  UPDATE_STATUS_BAR_WIDGET: "updateStatusBarWidget",
  STATUS_BAR_WIDGET_CLICKED: "statusBarWidgetClicked",
  SET_STATUS_BAR_MESSAGE: "setStatusBarMessage",
  SHOW_HINT: "showHint"
} as const;

const widgetIdSchema = z.object({ widgetId: z.string().min(1) });

/** How a widget looks from now on; a part left out keeps what it had, `null` clears it. */
const widgetStateSchema = widgetIdSchema.extend({
  text: z.string().nullable().optional(),
  tooltip: z.string().nullable().optional(),
  icon: z.string().nullable().optional(),
  isVisible: z.boolean().optional()
});

/** The text of the status bar's message slot; empty clears it. */
const statusMessageSchema = z.object({ text: z.string() });

/** The payload that changes how one of the plugin's status bar widgets looks. */
export type WidgetState = z.infer<typeof widgetStateSchema>;
/** The payload naming the widget the user clicked. */
type WidgetId = z.infer<typeof widgetIdSchema>;
/** The payload that sets the status bar's message. */
type StatusMessage = z.infer<typeof statusMessageSchema>;

/** What each message of this area carries and what answering it returns. */
export interface StatusBarProtocolMap {
  [StatusBarMessageType.UPDATE_STATUS_BAR_WIDGET]: ProtocolWithReturn<WidgetState, void>;
  [StatusBarMessageType.STATUS_BAR_WIDGET_CLICKED]: ProtocolWithReturn<WidgetId, void>;
  [StatusBarMessageType.SET_STATUS_BAR_MESSAGE]: ProtocolWithReturn<StatusMessage, void>;
  [StatusBarMessageType.SHOW_HINT]: ProtocolWithReturn<StatusMessage, void>;
}

export const STATUS_BAR_SCHEMAS = {
  [StatusBarMessageType.UPDATE_STATUS_BAR_WIDGET]: {
    data: widgetStateSchema,
    returns: nothingSchema
  },
  [StatusBarMessageType.STATUS_BAR_WIDGET_CLICKED]: {
    data: widgetIdSchema,
    returns: nothingSchema
  },
  [StatusBarMessageType.SET_STATUS_BAR_MESSAGE]: {
    data: statusMessageSchema,
    returns: nothingSchema
  },
  [StatusBarMessageType.SHOW_HINT]: {
    data: statusMessageSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof StatusBarProtocolMap, MessageSchemas>;
