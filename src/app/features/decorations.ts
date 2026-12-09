import type { PluginFeatureContext } from "#src/app/feature.js";
import { routeHighlighterClick } from "#src/ide/editor/highlights/highlighter-clicks.js";
import { MessageType } from "#src/protocol/names/message-type.js";

/** Hands a press on a gutter icon to the `onClick` of the highlighters that drew it. */
export function highlighterClicksFeature({ link }: PluginFeatureContext) {
  link.onMessage(MessageType.HIGHLIGHTER_CLICKED, ({ data }) => routeHighlighterClick(data));
}
