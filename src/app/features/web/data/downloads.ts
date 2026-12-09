import type { PluginFeatureContext } from "#src/app/feature.js";
import { MessageType } from "#src/protocol/names/message-type.js";
import { resetDownloads, routeTransferEvent } from "#src/web-apis/downloads/transfer.js";

/** What chrome.downloads listens to and starts with the plugin. */
export function downloadsFeature({ link }: PluginFeatureContext) {
  link.onMessage(MessageType.TRANSFER_EVENT, ({ data }) => routeTransferEvent(data));
  return resetDownloads;
}
