package com.avi12.intellijsvelte.web.commands

import com.avi12.intellijsvelte.actions.contextOf
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.CommandsField
import com.avi12.intellijsvelte.wire.web.CommandsMessage
import com.intellij.openapi.actionSystem.ActionGroup
import com.intellij.openapi.actionSystem.ActionUpdateThread
import com.intellij.openapi.actionSystem.AnAction
import com.intellij.openapi.actionSystem.AnActionEvent
import com.intellij.openapi.actionSystem.CommonDataKeys
import com.intellij.openapi.actionSystem.Separator
import com.intellij.openapi.actionSystem.ToggleAction
import com.intellij.openapi.project.DumbAware
import com.intellij.openapi.project.DumbAwareAction

private fun hasSelection(event: AnActionEvent): Boolean =
  event
    .getData(CommonDataKeys.EDITOR)
    ?.takeUnless { it.isDisposed }
    ?.selectionModel
    ?.hasSelection()
    ?: false

private fun report(
  menus: ProjectMenus,
  event: AnActionEvent,
  id: String
) {
  val where = contextOf(event, null)
  val editor = event.getData(CommonDataKeys.EDITOR)?.takeUnless { it.isDisposed }
  menus.context.send(
    CommandsMessage.CONTEXT_MENU_CLICKED,
    jsonObject(
      Field.ID to id.toJson(),
      Field.PATH to where.path.toJson(),
      Field.SELECTED_PATHS to JsonArray(where.selectedPaths.map { it.toJson() }),
      Field.SELECTION_START to (where.selectionStart?.toJson() ?: JsonNull),
      Field.SELECTION_END to (where.selectionEnd?.toJson() ?: JsonNull),
      CommandsField.SELECTION_TEXT to editor?.selectionModel?.selectedText.toJson(),
      Field.PLACE to where.place.toJson()
    )
  )
}

private fun actionFor(
  menus: ProjectMenus,
  place: MenuPlace,
  item: MenuItem
): AnAction {
  val action =
    when {
      item.type == MenuItemType.SEPARATOR -> return Separator.create()
      menus.model.hasChildren(item.id) -> SubmenuGroup(menus, place, item)
      item.type == MenuItemType.CHECKBOX -> CheckboxItem(menus, item)
      else -> PlainItem(menus, item)
    }
  action.templatePresentation.setText(item.title, false)
  return action
}

private fun childrenFor(
  menus: ProjectMenus,
  place: MenuPlace,
  parentId: String?,
  event: AnActionEvent?
): Array<AnAction> {
  val isElsewhere = event?.project != menus.context.project
  if (isElsewhere) {
    return AnAction.EMPTY_ARRAY
  }
  val isTextSelected = hasSelection(event)
  return menus.model
    .childrenOf(parentId, place, isTextSelected)
    .map { actionFor(menus, place, it) }
    .toTypedArray()
}

/** The plugin's top-level items of one of the IDE's menus, inline; empty in another project's window. */
internal class MenuRootGroup(
  private val menus: ProjectMenus,
  private val place: MenuPlace
) : ActionGroup(),
  DumbAware {
  override fun getActionUpdateThread(): ActionUpdateThread = ActionUpdateThread.BGT

  override fun getChildren(event: AnActionEvent?): Array<AnAction> = childrenFor(menus, place, null, event)
}

private class SubmenuGroup(
  private val menus: ProjectMenus,
  private val place: MenuPlace,
  private val item: MenuItem
) : ActionGroup(),
  DumbAware {
  init {
    templatePresentation.isPopupGroup = true
  }

  override fun getActionUpdateThread(): ActionUpdateThread = ActionUpdateThread.BGT

  override fun getChildren(event: AnActionEvent?): Array<AnAction> = childrenFor(menus, place, item.id, event)

  override fun update(event: AnActionEvent) {
    event.presentation.isEnabled = item.isEnabled
  }
}

private class PlainItem(
  private val menus: ProjectMenus,
  private val item: MenuItem
) : DumbAwareAction() {
  override fun getActionUpdateThread(): ActionUpdateThread = ActionUpdateThread.BGT

  override fun update(event: AnActionEvent) {
    event.presentation.isEnabled = item.isEnabled
  }

  override fun actionPerformed(event: AnActionEvent) = report(menus, event, item.id)
}

private class CheckboxItem(
  private val menus: ProjectMenus,
  private val item: MenuItem
) : ToggleAction(),
  DumbAware {
  override fun getActionUpdateThread(): ActionUpdateThread = ActionUpdateThread.BGT

  override fun isSelected(event: AnActionEvent): Boolean = item.isSelected

  override fun setSelected(
    event: AnActionEvent,
    state: Boolean
  ) = report(menus, event, item.id)

  override fun update(event: AnActionEvent) {
    super.update(event)
    event.presentation.isEnabled = item.isEnabled
  }
}
