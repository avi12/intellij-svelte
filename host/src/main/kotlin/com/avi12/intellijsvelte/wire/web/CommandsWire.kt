package com.avi12.intellijsvelte.wire.web

/** The messages of chrome.commands, chrome.contextMenus and chrome.action: mirrors `src/protocol/areas/web/commands.ts`. */
internal object CommandsMessage {
  const val GET_COMMANDS = "getCommands"
  const val OPEN_SHORTCUT_SETTINGS = "openShortcutSettings"
  const val SET_CONTEXT_MENUS = "setContextMenus"
  const val CONTEXT_MENU_CLICKED = "contextMenuClicked"
  const val CONTEXT_MENU_SHOWN = "contextMenuShown"
}

/** The member names of those messages that `Field` does not already have. */
internal object CommandsField {
  const val IDS = "ids"
  const val PARENT_ID = "parentId"
  const val CONTEXTS = "contexts"
  const val SHORTCUT = "shortcut"
  const val SELECTION_TEXT = "selectionText"
  const val GROUPS = "groups"
  const val IS_COMPUTED_ON_SHOW = "isComputedOnShow"
}
