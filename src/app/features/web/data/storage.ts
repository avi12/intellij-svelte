import type { PluginFeatureContext } from "#src/app/feature.js";
import { startAlarms } from "#src/web-apis/storage/services/alarms.js";

/** What chrome.storage, navigator.credentials and chrome.alarms listens to and starts with the plugin. */
export function storageFeature({ connected }: PluginFeatureContext) {
  return startAlarms(connected);
}
