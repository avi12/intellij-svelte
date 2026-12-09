package com.avi12.intellijsvelte.ui.menu

import com.avi12.intellijsvelte.icons.IconSources
import com.avi12.intellijsvelte.web.commands.MenuItem
import com.avi12.intellijsvelte.web.commands.MenuItemType
import com.intellij.openapi.actionSystem.ActionGroup
import com.intellij.openapi.actionSystem.ActionManager
import com.intellij.openapi.actionSystem.ActionUpdateThread
import com.intellij.openapi.actionSystem.AnAction
import com.intellij.openapi.actionSystem.AnActionEvent
import com.intellij.openapi.actionSystem.Separator
import com.intellij.openapi.actionSystem.ToggleAction
import com.intellij.openapi.actionSystem.ex.ActionUtil
import com.intellij.openapi.project.DumbAware
import com.intellij.openapi.project.DumbAwareAction
import javax.swing.Icon

/**
 * One menu or toolbar as IDE actions: what is under an item (read each time it opens), whether it has anything
 * under it, and what choosing an item does.
 */
internal class MenuDrawing(
  val childrenOf: (parentId: String?, event: AnActionEvent?) -> List<MenuItem>,
  val hasChildren: (id: String) -> Boolean,
  val choose: (event: AnActionEvent, id: String) -> Unit
) {
  fun actions(
    parentId: String?,
    event: AnActionEvent?
  ): Array<AnAction> = childrenOf(parentId, event).mapNotNull(::actionFor).toTypedArray()

  private fun actionFor(item: MenuItem): AnAction? {
    val isSeparator = item.type == MenuItemType.SEPARATOR
    // An action of the IDE draws and runs itself
    val actionId = item.actionId
    return when {
      isSeparator -> Separator.create()
      actionId != null -> ActionManager.getInstance().getAction(actionId)
      else -> ownAction(item)
    }
  }

  private fun ownAction(item: MenuItem): AnAction {
    val icon = item.icon?.let { IconSources.named(it) ?: IconSources.file(it) }
    val isRadio = item.type == MenuItemType.RADIO
    val isToggled = item.type == MenuItemType.CHECKBOX || (isRadio && icon != null)
    val action =
      when {
        hasChildren(item.id) -> SubmenuGroup(this, item)
        isToggled -> ToggleItem(this, item)
        else -> PlainItem(this, item)
      }
    val mark: Icon? =
      if (isRadio) {
        RadioMark(item.isSelected)
      } else {
        null
      }
    val presentation = action.templatePresentation
    presentation.setText(item.title, false)
    presentation.icon = icon ?: mark
    // A toolbar button without an icon shows its title
    presentation.putClientProperty(ActionUtil.SHOW_TEXT_IN_TOOLBAR, icon == null)
    return action
  }
}

private class SubmenuGroup(
  private val menu: MenuDrawing,
  private val item: MenuItem
) : ActionGroup(),
  DumbAware {
  init {
    templatePresentation.isPopupGroup = true
  }

  override fun getActionUpdateThread(): ActionUpdateThread = ActionUpdateThread.BGT

  override fun getChildren(event: AnActionEvent?): Array<AnAction> = menu.actions(item.id, event)

  override fun update(event: AnActionEvent) {
    event.presentation.isEnabled = item.isEnabled
  }
}

private class PlainItem(
  private val menu: MenuDrawing,
  private val item: MenuItem
) : DumbAwareAction() {
  override fun getActionUpdateThread(): ActionUpdateThread = ActionUpdateThread.BGT

  override fun update(event: AnActionEvent) {
    event.presentation.isEnabled = item.isEnabled
  }

  override fun actionPerformed(event: AnActionEvent) = menu.choose(event, item.id)
}

private class ToggleItem(
  private val menu: MenuDrawing,
  private val item: MenuItem
) : ToggleAction(),
  DumbAware {
  override fun getActionUpdateThread(): ActionUpdateThread = ActionUpdateThread.BGT

  override fun isSelected(event: AnActionEvent): Boolean = item.isSelected

  override fun setSelected(
    event: AnActionEvent,
    state: Boolean
  ) = menu.choose(event, item.id)

  override fun update(event: AnActionEvent) {
    super.update(event)
    event.presentation.isEnabled = item.isEnabled
  }
}
