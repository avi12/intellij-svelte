import type { PluginFeatureContext } from "#src/app/feature.js";
import { RuntimeMessageType } from "#src/protocol/areas/web/runtime/runtime.js";
import { IdleDetector } from "#src/web-apis/runtime/environment/idle-detector.js";
import { startLifecycle } from "#src/web-apis/runtime/lifecycle.js";
import { reportPluginChange } from "#src/web-apis/runtime/management.js";

/** What chrome.runtime, chrome.management, IdleDetector and chrome.proxy listens to and starts with the plugin. */
export function runtimeFeature({ link, connected }: PluginFeatureContext) {
  link.onMessage(RuntimeMessageType.IDLE_STATE_CHANGED, ({ data }) => IdleDetector.report(data));
  link.onMessage(RuntimeMessageType.PLUGIN_CHANGED, ({ data }) => reportPluginChange(data));
  return startLifecycle(connected);
}
