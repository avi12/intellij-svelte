import type { PluginFeatureContext } from "#src/app/feature.js";
import { MessageType } from "#src/protocol/names/message-type.js";
import { routeMenuClick } from "#src/web-apis/commands/context-menus.js";

/** Hands a click on a context menu item to `contextMenus`. */
export function commandsFeature({ link, connected }: PluginFeatureContext) {
  link.onMessage(MessageType.CONTEXT_MENU_CLICKED, async ({ data }) => {
    await connected;
    await routeMenuClick(data);
  });
}
