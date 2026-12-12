import type { PluginFeatureContext } from "#src/app/feature.js";
import { routeGutterClick } from "#src/ide/editor/gutter/gutter-clicks.js";
import { MessageType } from "#src/protocol/names/message-type.js";

/**
 * Hands a click in the gutter (an icon, a menu entry, a line of a gutter text column) to the `onClick` that drew it,
 * whether a provider or `addHighlighters` did.
 *
 * @example
 * runPlugin({ features: [gutterClicksFeature] });
 * @param context - What `runPlugin` gives a feature.
 * @returns What stops listening.
 */
export function gutterClicksFeature({ link, connected }: PluginFeatureContext) {
  return link.onMessage(MessageType.GUTTER_CLICKED, async ({ data }) => {
    await connected;
    await routeGutterClick(data);
  });
}
