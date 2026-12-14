import type { PluginFeatureContext } from "#src/app/feature.js";
import { DownloadsMessageType } from "#src/protocol/areas/web/data/downloads.js";
import { resetDownloads, routeTransferEvent } from "#src/web-apis/downloads/transfer.js";

/** What chrome.downloads listens to and starts with the plugin. */
export function downloadsFeature({ link }: PluginFeatureContext) {
  link.onMessage(DownloadsMessageType.TRANSFER_EVENT, ({ data }) => routeTransferEvent(data));
  return resetDownloads;
}
