package com.avi12.intellijsvelte.gutter

import com.avi12.intellijsvelte.cosmetics.IconResolver
import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.openapi.actionSystem.ActionUpdateThread
import com.intellij.openapi.actionSystem.AnAction
import com.intellij.openapi.actionSystem.AnActionEvent
import javax.swing.Icon

/** An action of the gutter: an icon's click, or an entry of a right-click menu. */
internal class GutterAction(
  title: String?,
  icon: Icon?,
  private val perform: (AnActionEvent) -> Unit
) : AnAction(title, null, icon),
  HostExtension {
  override fun getActionUpdateThread(): ActionUpdateThread = ActionUpdateThread.BGT

  override fun actionPerformed(event: AnActionEvent) = perform(event)
}

/** The entries of a right-click menu, each sending its `clickId` through [send]; their icons are drawn as it opens. */
internal fun menuActions(
  menu: List<GutterMenuItem>,
  send: (String) -> Unit
): List<AnAction> =
  menu.map { item ->
    GutterAction(item.title, IconResolver.fromWire(item.icon)) {
      send(item.clickId)
    }
  }
