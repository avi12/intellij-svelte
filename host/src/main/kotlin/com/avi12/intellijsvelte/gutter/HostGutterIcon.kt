package com.avi12.intellijsvelte.gutter

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.openapi.actionSystem.ActionGroup
import com.intellij.openapi.actionSystem.AnAction
import com.intellij.openapi.actionSystem.DefaultActionGroup
import com.intellij.openapi.editor.markup.GutterIconRenderer
import com.intellij.openapi.project.Project
import java.awt.event.MouseEvent
import javax.swing.Icon

/** Where a gutter icon is: the project it is in and, worked out at the click, the spot it stands beside. */
internal class GutterPlace(
  val project: Project?,
  val spot: () -> GutterSpot?
)

/** Where a click on a line marker leads, as [targets] (which tell two of them apart) and what opens them. */
internal class GutterNavigation(
  val targets: List<Any>,
  val open: (MouseEvent?) -> Unit
)

/**
 * The one renderer of every gutter icon the app draws: its [icon] (resolved once, never while painting), tooltip,
 * accessible name and alignment, and what a click does, which is the app's `onClick`, the popup, or [navigation] (a
 * line marker's targets), in that order. A right click lists the menu.
 */
internal class HostGutterIcon(
  private val mark: GutterMark,
  private val icon: Icon,
  private val place: GutterPlace,
  private val navigation: GutterNavigation? = null
) : GutterIconRenderer(),
  HostExtension {
  override fun getIcon(): Icon = icon

  override fun getTooltipText(): String? = mark.tooltip

  override fun getAccessibleName(): String = mark.accessibleName ?: super.getAccessibleName()

  override fun getAlignment(): Alignment =
    when (mark.alignment) {
      GutterAlignment.LEFT -> Alignment.LEFT
      GutterAlignment.CENTER -> Alignment.CENTER
      GutterAlignment.RIGHT -> Alignment.RIGHT
    }

  override fun isNavigateAction(): Boolean = action != null

  override fun getClickAction(): AnAction? = action

  override fun getPopupMenuActions(): ActionGroup? {
    val hasMenu = mark.menu.isNotEmpty()
    if (!hasMenu) {
      return null
    }
    return DefaultActionGroup(menuActions(mark.menu, ::send))
  }

  private val action by lazy { clickActionOf(mark, icon, navigation, ::send) }

  private fun send(clickId: String) {
    val project = place.project ?: return
    val spot = place.spot() ?: return
    sendGutterClick(project, clickId, spot)
  }

  override fun equals(other: Any?): Boolean =
    other is HostGutterIcon && other.mark == mark && other.navigation?.targets == navigation?.targets

  override fun hashCode(): Int = 31 * mark.hashCode() + (navigation?.targets?.hashCode() ?: 0)
}

private fun clickActionOf(
  mark: GutterMark,
  icon: Icon,
  navigation: GutterNavigation?,
  send: (String) -> Unit
): AnAction? {
  val clickId = mark.clickId
  val popup = mark.popup
  val open = navigation?.open
  return when {
    clickId != null -> GutterAction(mark.accessibleName, icon) { send(clickId) }
    popup != null -> GutterAction(mark.accessibleName, icon) { showGutterPopup(popup, it) }
    open != null -> GutterAction(mark.accessibleName, icon) { open(it.inputEvent as? MouseEvent) }
    else -> null
  }
}
