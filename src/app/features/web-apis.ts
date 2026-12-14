import type { PluginFeatureContext } from "#src/app/feature.js";
import { PropertiesMessageType } from "#src/protocol/areas/platform/properties.js";
import { SessionMessageType } from "#src/protocol/areas/platform/session.js";
import { NotificationsMessageType } from "#src/protocol/areas/ui/notifications.js";
import { routeNotificationEvent } from "#src/web-apis/notifications/notification-registry.js";
import { applyEnvironment, applyTheme } from "#src/web-apis/page/match-media.js";
import { applyPropertyChange } from "#src/web-apis/storage/storage.js";

/** Keeps `matchMedia("(prefers-color-scheme: dark)")` and the other media features in step with the IDE. */
export function themeFeature({ link }: PluginFeatureContext) {
  link.onMessage(SessionMessageType.THEME_CHANGED, ({ data }) => applyTheme(data));
  link.onMessage(SessionMessageType.ENVIRONMENT_CHANGED, ({ data }) => applyEnvironment(data));
  link.onMessage(PropertiesMessageType.PROPERTY_CHANGED, ({ data }) => applyPropertyChange(data));
}

/** Hands what happened to a notification to the `Notification` that showed it. */
export function notificationEventsFeature({ link }: PluginFeatureContext) {
  link.onMessage(NotificationsMessageType.NOTIFICATION_EVENT, ({ data }) => routeNotificationEvent(data));
}
