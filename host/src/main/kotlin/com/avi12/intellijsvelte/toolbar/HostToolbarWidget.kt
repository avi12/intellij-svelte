package com.avi12.intellijsvelte.toolbar

import com.avi12.intellijsvelte.actions.hideWhenUnavailable
import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.openapi.actionSystem.ActionManager
import com.intellij.openapi.actionSystem.ActionUpdateThread
import com.intellij.openapi.actionSystem.AnAction
import com.intellij.openapi.actionSystem.AnActionEvent
import com.intellij.openapi.actionSystem.Presentation
import com.intellij.openapi.actionSystem.ex.CustomComponentAction
import javax.swing.JComponent

/**
 * A widget of the IDE's top bar the app draws: in place of a button the toolbar shows the component of the surface
 * named by the action's id, which handles its own clicks and menus and is sized by its CSS.
 */
class HostToolbarWidget :
  AnAction(),
  CustomComponentAction,
  HostExtension {
  override fun getActionUpdateThread(): ActionUpdateThread = ActionUpdateThread.BGT

  override fun update(event: AnActionEvent) = hideWhenUnavailable(event, this)

  // The component takes the clicks: the toolbar never runs the action itself
  override fun actionPerformed(event: AnActionEvent) = Unit

  override fun createCustomComponent(
    presentation: Presentation,
    place: String
  ): JComponent = ToolbarSurfacePanel(ActionManager.getInstance().getId(this).orEmpty(), presentation.text)
}
