import type { PluginFeatureContext } from "#src/app/feature.js";
import { routeAudioInputEvent } from "#src/audio/audio-input.js";
import { MessageType } from "#src/protocol/names/message-type.js";
import { routeNotificationEvent } from "#src/web-apis/notifications/notification-registry.js";
import { applyEnvironment, applyTheme } from "#src/web-apis/page/match-media.js";
import { applyPropertyChange } from "#src/web-apis/storage/storage.js";

/** Keeps `matchMedia("(prefers-color-scheme: dark)")` and the other media features in step with the IDE. */
export function themeFeature({ link }: PluginFeatureContext) {
  link.onMessage(MessageType.THEME_CHANGED, ({ data }) => applyTheme(data));
  link.onMessage(MessageType.ENVIRONMENT_CHANGED, ({ data }) => applyEnvironment(data));
  link.onMessage(MessageType.PROPERTY_CHANGED, ({ data }) => applyPropertyChange(data));
}

/** Hands what happened to a notification to the `Notification` that showed it. */
export function notificationEventsFeature({ link }: PluginFeatureContext) {
  link.onMessage(MessageType.NOTIFICATION_EVENT, ({ data }) => routeNotificationEvent(data));
}

/** Hands the audio a microphone captured, and the failure that ended one, to the `AudioInput` it came from. */
export function audioEventsFeature({ link }: PluginFeatureContext) {
  link.onMessage(MessageType.AUDIO_INPUT_EVENT, ({ data }) => routeAudioInputEvent(data));
}
