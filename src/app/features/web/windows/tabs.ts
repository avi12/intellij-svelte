import type { PluginFeatureContext } from "#src/app/feature.js";
import { TabsMessageType } from "#src/protocol/areas/web/windows/tabs.js";
import { routeTabsSnapshot } from "#src/web-apis/tabs/events.js";

/** What chrome.tabs and chrome.windows listens to and starts with the plugin. */
export function tabsFeature({ link }: PluginFeatureContext) {
  link.onMessage(TabsMessageType.TABS_CHANGED, ({ data }) => routeTabsSnapshot(data));
}
