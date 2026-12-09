import type { PluginFeatureContext } from "#src/app/feature.js";
import { MessageType } from "#src/protocol/names/message-type.js";
import { routeOmniboxCancelled, routeOmniboxEntered } from "#src/web-apis/panels/omnibox.js";

/** Hands what the user did with a suggestion of the search tab to `omnibox`. */
export function panelsFeature({ link, connected }: PluginFeatureContext) {
  link.onMessage(MessageType.OMNIBOX_ENTERED, async ({ data: { text } }) => {
    await connected;
    routeOmniboxEntered(text);
  });
  link.onMessage(MessageType.OMNIBOX_CANCELLED, async () => {
    await connected;
    routeOmniboxCancelled();
  });
}
