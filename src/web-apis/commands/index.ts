// What this folder gives plugins: chrome.commands, chrome.contextMenus and chrome.action.

export { action } from "./action.ts";
export { commands } from "./commands.ts";
export type { Command } from "./commands.ts";
export { ContextMenuError, contextMenus } from "./context-menus.ts";
export type { CreateProperties, MenuItemId, OnClickData, OnShownData, UpdateProperties } from "./context-menus.ts";
export { ContextType, ItemType } from "./enums.ts";
export type { ActionClickInfo } from "./events.ts";
export { UnknownCommandError } from "./own-commands.ts";
