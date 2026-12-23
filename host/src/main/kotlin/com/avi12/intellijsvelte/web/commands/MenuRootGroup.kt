package com.avi12.intellijsvelte.web.commands

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.ui.menu.MenuDrawing
import com.intellij.openapi.actionSystem.ActionGroup
import com.intellij.openapi.actionSystem.ActionUpdateThread
import com.intellij.openapi.actionSystem.AnAction
import com.intellij.openapi.actionSystem.AnActionEvent
import com.intellij.openapi.actionSystem.CommonDataKeys

private fun hasSelection(event: AnActionEvent?): Boolean =
  event
    ?.getData(CommonDataKeys.EDITOR)
    ?.takeUnless { it.isDisposed }
    ?.selectionModel
    ?.hasSelection()
    ?: false

/** The plugin's top-level items of one of the IDE's groups, inline; empty in another project's window. */
internal class MenuRootGroup(
  private val menus: ProjectMenus,
  private val groupId: String
) : ActionGroup(),
  HostExtension {
  private val drawing =
    MenuDrawing(
      childrenOf = { parentId, event -> menus.model.childrenOf(parentId, groupId, hasSelection(event)) },
      hasChildren = { menus.model.hasChildren(it) },
      choose = menus::reportClick
    )

  override fun getActionUpdateThread(): ActionUpdateThread = ActionUpdateThread.BGT

  override fun getChildren(event: AnActionEvent?): Array<AnAction> {
    val isElsewhere = event?.project != menus.context.project
    if (isElsewhere) {
      return AnAction.EMPTY_ARRAY
    }
    menus.computeFor(event)
    return drawing.actions(null, event)
  }
}
