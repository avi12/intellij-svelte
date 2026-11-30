package com.avi12.intellijsvelte.decorations

import com.intellij.openapi.actionSystem.ActionUpdateThread
import com.intellij.openapi.actionSystem.AnAction
import com.intellij.openapi.actionSystem.AnActionEvent
import com.intellij.openapi.editor.markup.GutterIconRenderer
import javax.swing.Icon

/** An icon in the gutter beside a marked line; [onClick], when there is one, runs on a press and shows a hand. */
internal class HostGutterIcon(
  private val icon: Icon,
  private val tooltip: String?,
  private val onClick: (() -> Unit)?
) : GutterIconRenderer() {
  override fun getIcon(): Icon = icon

  override fun getTooltipText(): String? = tooltip

  override fun isNavigateAction(): Boolean = onClick != null

  override fun getClickAction(): AnAction? =
    onClick?.let { press ->
      object : AnAction() {
        override fun getActionUpdateThread(): ActionUpdateThread = ActionUpdateThread.BGT

        override fun actionPerformed(event: AnActionEvent) = press()
      }
    }

  override fun equals(other: Any?): Boolean = other is HostGutterIcon && other.icon == icon && other.tooltip == tooltip

  override fun hashCode(): Int = 31 * icon.hashCode() + (tooltip?.hashCode() ?: 0)
}
