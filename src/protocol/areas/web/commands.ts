import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nonNegativeSchema, nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";
import { ContextType, ItemType } from "#src/web-apis/commands/enums.js";

/** The messages of chrome.commands, chrome.contextMenus and chrome.action: the host sends `contextMenuClicked`. */
export const CommandsMessageType = {
  GET_COMMANDS: "getCommands",
  OPEN_SHORTCUT_SETTINGS: "openShortcutSettings",
  SET_CONTEXT_MENUS: "setContextMenus",
  CONTEXT_MENU_CLICKED: "contextMenuClicked"
} as const;

const idSchema = z.string().min(1);

/** What the IDE knows of one of the plugin's actions; `shortcut` is empty when the keymap gives it none. */
const commandSchema = z.object({
  id: idSchema,
  description: z.string(),
  shortcut: z.string()
});

/** One item of the plugin's context menus, as the host draws it. */
const menuItemSchema = z.object({
  id: idSchema,
  parentId: idSchema.nullable(),
  type: z.enum(ItemType),
  title: z.string(),
  contexts: z.array(z.enum(ContextType)).min(1),
  isSelected: z.boolean(),
  isEnabled: z.boolean(),
  isVisible: z.boolean()
});

/** The item the user clicked, and where. */
const menuClickSchema = z.object({
  id: idSchema,
  path: z.string().nullable(),
  selectedPaths: z.array(z.string()),
  selectionStart: nonNegativeSchema.nullable(),
  selectionEnd: nonNegativeSchema.nullable(),
  selectionText: z.string().nullable(),
  place: z.string().nullable()
});

/** One item of the plugin's context menus. */
export type MenuItem = z.infer<typeof menuItemSchema>;
/** The click on one of them. */
export type MenuClick = z.infer<typeof menuClickSchema>;

/** What each message of this area carries and what answering it returns. */
export interface CommandsProtocolMap {
  [CommandsMessageType.GET_COMMANDS]: ProtocolWithReturn<{ ids: string[] }, z.infer<typeof commandSchema>[]>;
  [CommandsMessageType.OPEN_SHORTCUT_SETTINGS]: ProtocolWithReturn<Record<string, never>, void>;
  [CommandsMessageType.SET_CONTEXT_MENUS]: ProtocolWithReturn<{ items: MenuItem[] }, void>;
  [CommandsMessageType.CONTEXT_MENU_CLICKED]: ProtocolWithReturn<MenuClick, void>;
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
    data: z.object({ items: z.array(menuItemSchema) }),
    returns: nothingSchema
  },
  [CommandsMessageType.CONTEXT_MENU_CLICKED]: {
    data: menuClickSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof CommandsProtocolMap, MessageSchemas>;
