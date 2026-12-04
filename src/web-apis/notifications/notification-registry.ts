import { NotificationEventKind } from "#src/protocol/areas/ui/notifications.js";
import type { NotificationEvent } from "#src/protocol/areas/ui/notifications.js";

interface LiveNotification {
  readonly notificationId: number;
  readonly tag: string;
  close(): void;
  onAction(iAction: number): void;
  onClose(): void;
}

const live = new Map<number, LiveNotification>();

/** Keeps a shown notification reachable until the host says it is gone. */
export function trackNotification(notification: LiveNotification) {
  // As on the web, a tag names one notification: showing it again takes the older one away.
  if (notification.tag !== "") {
    for (const older of live.values()) {
      if (older.tag === notification.tag) {
        older.close();
      }
    }
  }

  live.set(notification.notificationId, notification);
}

/** Forgets a notification that was never shown. */
export function untrackNotification(notificationId: number) {
  live.delete(notificationId);
}

/** Hands what the host reported to the notification it is about; `runPlugin` calls it. */
export function routeNotificationEvent({ notificationId, kind, actionIndex }: NotificationEvent) {
  const notification = live.get(notificationId);
  if (!notification) {
    return;
  }

  const isAction = kind === NotificationEventKind.ACTION;
  if (isAction) {
    notification.onAction(actionIndex);
    return;
  }

  live.delete(notificationId);
  notification.onClose();
}
