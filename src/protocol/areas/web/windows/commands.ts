import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nonNegativeSchema, nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";
import { ContextType, ItemType } from "#src/web-apis/commands/enums.js";

/** The messages of chrome.commands, chrome.contextMenus and chrome.action: the host sends the last two. */
export const CommandsMessageType = {
  GET_COMMANDS: "getCommands",
  OPEN_SHORTCUT_SETTINGS: "openShortcutSettings",
  SET_CONTEXT_MENUS: "setContextMenus",
  CONTEXT_MENU_CLICKED: "contextMenuClicked",
  CONTEXT_MENU_SHOWN: "contextMenuShown"
} as const;

const idSchema = z.string().min(1);

/** What the IDE knows of one of the plugin's actions; `shortcut` is empty when the keymap gives it none. */
const commandSchema = z.object({
  id: idSchema,
  description: z.string(),
  shortcut: z.string()
});

/** One item of a menu or a toolbar, as the host draws it: of `contextMenus`, or of a component. */
const drawnMenuItemSchema = z.object({
  id: idSchema,
  parentId: idSchema.nullable(),
  type: z.enum(ItemType),
  title: z.string(),
  isSelected: z.boolean(),
  isEnabled: z.boolean(),
  isVisible: z.boolean(),
  /** An `AllIcons` name or the path of an image file. */
  icon: z.string().min(1).optional(),
  /** The action of the IDE the item stands for, which draws and runs itself. */
  actionId: idSchema.optional()
});

/** One item of the plugin's context menus: where it shows is `contexts` and the action groups of `groups`. */
const menuItemSchema = drawnMenuItemSchema.extend({
  contexts: z.array(z.enum(ContextType)),
  groups: z.array(idSchema)
});

const menuItemsSchema = z.object({
  items: z.array(menuItemSchema),
  /** Whether the host asks the app for the items as each menu opens. */
  isComputedOnShow: z.boolean()
});

/** Where the user was when a menu opened or an item of it was clicked. */
const menuPlaceSchema = z.object({
  path: z.string().nullable(),
  selectedPaths: z.array(z.string()),
  selectionStart: nonNegativeSchema.nullable(),
  selectionEnd: nonNegativeSchema.nullable(),
  selectionText: z.string().nullable(),
  place: z.string().nullable()
});

/** The item the user clicked, and where. */
const menuClickSchema = menuPlaceSchema.extend({ id: idSchema });

/** An item of a menu or a toolbar. */
export type DrawnMenuItem = z.infer<typeof drawnMenuItemSchema>;
/** One item of the plugin's context menus. */
export type MenuItem = z.infer<typeof menuItemSchema>;
/** The click on one of them. */
export type MenuClick = z.infer<typeof menuClickSchema>;
/** Where a menu opened. */
export type MenuShownPlace = z.infer<typeof menuPlaceSchema>;
/** The items the host is to draw. */
export type ContextMenuItems = z.infer<typeof menuItemsSchema>;

/** What each message of this area carries and what answering it returns. */
export interface CommandsProtocolMap {
  [CommandsMessageType.GET_COMMANDS]: ProtocolWithReturn<{ ids: string[] }, z.infer<typeof commandSchema>[]>;
  [CommandsMessageType.OPEN_SHORTCUT_SETTINGS]: ProtocolWithReturn<Record<string, never>, void>;
  [CommandsMessageType.SET_CONTEXT_MENUS]: ProtocolWithReturn<ContextMenuItems, void>;
  [CommandsMessageType.CONTEXT_MENU_CLICKED]: ProtocolWithReturn<MenuClick, void>;
  [CommandsMessageType.CONTEXT_MENU_SHOWN]: ProtocolWithReturn<MenuShownPlace, ContextMenuItems>;
}

export const COMMANDS_SCHEMAS = {
  [CommandsMessageType.GET_COMMANDS]: {
    data: z.object({ ids: z.array(idSchema) }),
    returns: z.array(commandSchema)
  },
  [CommandsMessageType.OPEN_SHORTCUT_SETTINGS]: {
    data: z.object({}).strict(),
    returns: nothingSchema
  },
  [CommandsMessageType.SET_CONTEXT_MENUS]: {
    data: menuItemsSchema,
    returns: nothingSchema
  },
  [CommandsMessageType.CONTEXT_MENU_CLICKED]: {
    data: menuClickSchema,
    returns: nothingSchema
  },
  [CommandsMessageType.CONTEXT_MENU_SHOWN]: {
    data: menuPlaceSchema,
    returns: menuItemsSchema
  }
} as const satisfies Record<keyof CommandsProtocolMap, MessageSchemas>;
