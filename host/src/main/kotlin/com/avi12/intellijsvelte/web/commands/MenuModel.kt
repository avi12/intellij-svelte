package com.avi12.intellijsvelte.web.commands

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.windows.CommandsField

/** The IDE's menus the `contexts` of an item name, by the group's id. */
internal enum class MenuPlace(
  val groupId: String
) {
  EDITOR("EditorPopupMenu"),
  FILE("ProjectViewPopupMenu"),
  TAB("EditorTabPopupMenu")
}

/** `ContextType` of `src/web-apis/commands/enums.ts`: the place each one is in. */
internal enum class MenuContext(
  val wireName: String,
  val places: Set<MenuPlace>
) {
  ALL("all", MenuPlace.entries.toSet()),
  EDITOR("editor", setOf(MenuPlace.EDITOR)),
  SELECTION("selection", setOf(MenuPlace.EDITOR)),
  FILE("file", setOf(MenuPlace.FILE)),
  TAB("tab", setOf(MenuPlace.TAB))
}

/** `ItemType` of `src/web-apis/commands/enums.ts`. */
internal enum class MenuItemType(
  val wireName: String
) {
  NORMAL("normal"),
  CHECKBOX("checkbox"),
  RADIO("radio"),
  SEPARATOR("separator")
}

/** One item of a menu or a toolbar; only those of `contextMenus` have `contexts` and `groups`. */
internal data class MenuItem(
  val id: String,
  val parentId: String?,
  val type: MenuItemType,
  val title: String,
  val contexts: Set<MenuContext>,
  val groups: Set<String>,
  val icon: String?,
  val actionId: String?,
  val isSelected: Boolean,
  val isEnabled: Boolean,
  val isVisible: Boolean
) {
  /** Whether the item shows in the IDE's group [groupId]; `selection` alone asks for selected text. */
  fun isShownIn(
    groupId: String,
    hasSelection: Boolean
  ): Boolean {
    val place = MenuPlace.entries.firstOrNull { it.groupId == groupId }
    val isInContext = contexts.any { place in it.places && (hasSelection || it != MenuContext.SELECTION) }
    val isThere = isInContext || groupId in groups
    return isVisible && isThere
  }
}

/** The items of one menu, in the order the app wrote them. */
internal class MenuModel(
  private val items: List<MenuItem>
) {
  private val byParent = items.groupBy { it.parentId }

  /** The action groups of the IDE that may have an item: the three places, and those the items name. */
  val groupIds: Set<String> = MenuPlace.entries.map { it.groupId }.toSet() + items.flatMap { it.groups }

  /** The visible items under [parentId], wherever the menu is. */
  fun childrenOf(parentId: String?): List<MenuItem> = byParent[parentId].orEmpty().filter { it.isVisible }

  fun childrenOf(
    parentId: String?,
    groupId: String,
    hasSelection: Boolean
  ): List<MenuItem> = byParent[parentId].orEmpty().filter { it.isShownIn(groupId, hasSelection) }

  fun hasChildren(id: String): Boolean = id in byParent

  companion object {
    val EMPTY = MenuModel(emptyList())

    fun parse(items: JsonValue): MenuModel = MenuModel(items.itemsOrEmpty().map(::parseItem))

    private fun parseItem(item: JsonValue): MenuItem {
      val type = item.requireString(Field.TYPE)
      val contexts = item.member(CommandsField.CONTEXTS).stringsOrEmpty()
      return MenuItem(
        id = item.requireString(Field.ID),
        parentId = item.member(CommandsField.PARENT_ID).stringOrNull(),
        type = MenuItemType.entries.firstOrNull { it.wireName == type } ?: error("Unknown menu item type: $type"),
        title = item.member(Field.TITLE).stringOrNull().orEmpty(),
        contexts = MenuContext.entries.filter { it.wireName in contexts }.toSet(),
        groups = item.member(CommandsField.GROUPS).stringsOrEmpty().toSet(),
        icon = item.member(Field.ICON).stringOrNull(),
        actionId = item.member(Field.ACTION_ID).stringOrNull(),
        isSelected = item.member(Field.IS_SELECTED).booleanOrNull() ?: false,
        isEnabled = item.member(Field.IS_ENABLED).booleanOrNull() ?: true,
        isVisible = item.member(Field.IS_VISIBLE).booleanOrNull() ?: true
      )
    }
  }
}
