import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { iconSchema } from "#src/protocol/areas/language/document/language-document.js";
import { nonNegativeSchema, nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Balloons: the app sends `notify` and `closeNotification`; the host sends `notificationEvent`. */
export const NotificationsMessageType = {
  NOTIFY: "notify",
  CLOSE_NOTIFICATION: "closeNotification",
  NOTIFICATION_EVENT: "notificationEvent"
} as const;

/**
 * The type of a notification, as `NotificationType` of the IntelliJ Platform.
 *
 * @see https://plugins.jetbrains.com/docs/intellij/notification-balloons.html
 */
export const NotificationType = {
  /** For generic information. */
  INFORMATION: "information",
  /** For events that need the user's action. */
  WARNING: "warning",
  /** For critical states. */
  ERROR: "error"
} as const;

/** One of `NotificationType`'s values. */
export type NotificationType = (typeof NotificationType)[keyof typeof NotificationType];

/** What happened to a notification. */
export const NotificationEventKind = {
  /** The user pressed one of the notification's actions. */
  ACTION: "action",
  /** The notification went away. */
  CLOSE: "close"
} as const;

/** One of `NotificationEventKind`'s values. */
export type NotificationEventKind = (typeof NotificationEventKind)[keyof typeof NotificationEventKind];

/** A balloon in the IDE's notification area, numbered by the sender so its events can be told apart. */
const notifySchema = z.object({
  notificationId: nonNegativeSchema,
  title: z.string(),
  content: z.string(),
  type: z.enum(NotificationType),
  isSticky: z.boolean(),
  actions: z.array(z.string()),
  icon: iconSchema.optional()
});

const notificationIdSchema = z.object({ notificationId: nonNegativeSchema });

/** The user pressed one of a notification's actions, or the notification went away. */
const notificationEventSchema = notificationIdSchema.extend({
  kind: z.enum(NotificationEventKind),
  actionIndex: z.int().min(-1)
});

/** The payload that shows a notification; its actions are buttons, reported by index. */
type Notify = z.infer<typeof notifySchema>;
/** The payload naming one notification, by the number its sender gave it. */
type NotificationId = z.infer<typeof notificationIdSchema>;
/** The payload of what happened to a notification: which kind, and the index of the action pressed. */
export type NotificationEvent = z.infer<typeof notificationEventSchema>;

/** What each message of this area carries and what answering it returns. */
export interface NotificationsProtocolMap {
  [NotificationsMessageType.NOTIFY]: ProtocolWithReturn<Notify, void>;
  [NotificationsMessageType.CLOSE_NOTIFICATION]: ProtocolWithReturn<NotificationId, void>;
  [NotificationsMessageType.NOTIFICATION_EVENT]: ProtocolWithReturn<NotificationEvent, void>;
}

export const NOTIFICATIONS_SCHEMAS = {
  [NotificationsMessageType.NOTIFY]: {
    data: notifySchema,
    returns: nothingSchema
  },
  [NotificationsMessageType.CLOSE_NOTIFICATION]: {
    data: notificationIdSchema,
    returns: nothingSchema
  },
  [NotificationsMessageType.NOTIFICATION_EVENT]: {
    data: notificationEventSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof NotificationsProtocolMap, MessageSchemas>;
