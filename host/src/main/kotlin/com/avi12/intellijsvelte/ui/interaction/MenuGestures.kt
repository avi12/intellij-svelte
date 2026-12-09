package com.avi12.intellijsvelte.ui.interaction

import com.intellij.ui.PopupHandler
import java.awt.Component
import java.awt.Point
import javax.swing.JComponent
import javax.swing.SwingUtilities

/**
 * Opens context menus. A pointer event goes to the deepest component, so every control listens and, as on the web,
 * the nearest one up from it that has a menu answers.
 */
internal object MenuGestures : PopupHandler() {
  /** The client property of a control that has a menu: its [ContextMenuPopup]. */
  val KEY: Any = ContextMenuPopup::class.java

  fun install(control: JComponent) = control.addMouseListener(this)

  override fun invokePopup(
    component: Component,
    x: Int,
    y: Int
  ) {
    val target =
      generateSequence(component) { it.parent }
        .filterIsInstance<JComponent>()
        .firstOrNull { it.getClientProperty(KEY) != null }
        ?: return
    val menu = target.getClientProperty(KEY) as? ContextMenuPopup ?: return
    menu.ask(SwingUtilities.convertPoint(component, Point(x, y), target))
  }
}
