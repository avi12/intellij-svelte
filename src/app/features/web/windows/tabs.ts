import type { PluginFeatureContext } from "#src/app/feature.js";
import { MessageType } from "#src/protocol/names/message-type.js";
import { routeTabsSnapshot } from "#src/web-apis/tabs/events.js";

/** What chrome.tabs and chrome.windows listens to and starts with the plugin. */
export function tabsFeature({ link }: PluginFeatureContext) {
  link.onMessage(MessageType.TABS_CHANGED, ({ data }) => routeTabsSnapshot(data));
}
