import type { PluginFeatureContext } from "#src/app/feature.js";
import { CommandsMessageType } from "#src/protocol/areas/web/windows/commands.js";
import { computeMenuItems, routeMenuClick } from "#src/web-apis/commands/context-menus.js";

/** Hands the clicks and openings of the context menus to `contextMenus`. */
export function commandsFeature({ link, connected }: PluginFeatureContext) {
  link.onMessage(CommandsMessageType.CONTEXT_MENU_CLICKED, async ({ data }) => {
    await connected;
    await routeMenuClick(data);
  });
  link.onMessage(CommandsMessageType.CONTEXT_MENU_SHOWN, async ({ data }) => {
    await connected;
    return computeMenuItems(data);
  });
}
