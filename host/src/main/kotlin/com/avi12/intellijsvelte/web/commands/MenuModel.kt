package com.avi12.intellijsvelte.web.commands

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.CommandsField

/** The IDE's menus items can be in, by the group's id. */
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
  SEPARATOR("separator")
}

internal data class MenuItem(
  val id: String,
  val parentId: String?,
  val type: MenuItemType,
  val title: String,
  val contexts: Set<MenuContext>,
  val isSelected: Boolean,
  val isEnabled: Boolean,
  val isVisible: Boolean
) {
  /** Whether the item shows in [place]; `selection` alone asks for selected text. */
  fun isShownIn(
    place: MenuPlace,
    hasSelection: Boolean
  ): Boolean {
    val isThere = contexts.any { place in it.places && (hasSelection || it != MenuContext.SELECTION) }
    return isVisible && isThere
  }
}

/** The items of one `setContextMenus`, in the order the app created them. */
internal class MenuModel(
  private val items: List<MenuItem>
) {
  private val byParent = items.groupBy { it.parentId }

  fun childrenOf(
    parentId: String?,
    place: MenuPlace,
    hasSelection: Boolean
  ): List<MenuItem> = byParent[parentId].orEmpty().filter { it.isShownIn(place, hasSelection) }

  fun hasChildren(id: String): Boolean = id in byParent

  companion object {
    val EMPTY = MenuModel(emptyList())

    fun parse(data: JsonValue): MenuModel = MenuModel(data.member(Field.ITEMS).itemsOrEmpty().map(::parseItem))

    private fun parseItem(item: JsonValue): MenuItem {
      val type = item.requireString(Field.TYPE)
      val contexts = item.member(CommandsField.CONTEXTS).stringsOrEmpty()
      return MenuItem(
        id = item.requireString(Field.ID),
        parentId = item.member(CommandsField.PARENT_ID).stringOrNull(),
        type = MenuItemType.entries.firstOrNull { it.wireName == type } ?: error("Unknown menu item type: $type"),
        title = item.member(Field.TITLE).stringOrNull().orEmpty(),
        contexts = MenuContext.entries.filter { it.wireName in contexts }.toSet(),
        isSelected = item.member(Field.IS_SELECTED).booleanOrNull() ?: false,
        isEnabled = item.member(Field.IS_ENABLED).booleanOrNull() ?: true,
        isVisible = item.member(Field.IS_VISIBLE).booleanOrNull() ?: true
      )
    }
  }
}
