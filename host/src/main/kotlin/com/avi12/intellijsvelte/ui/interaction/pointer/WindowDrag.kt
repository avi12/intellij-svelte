package com.avi12.intellijsvelte.ui.interaction.pointer

import com.intellij.ui.WindowMoveListener
import javax.swing.JComponent

private const val DRAG = "intellij-svelte.windowDrag"

/** `window-drag: move`: the user drags the window an element is in by the element, as by a title bar. */
internal object WindowDrag {
  fun apply(
    component: JComponent,
    isDragged: Boolean
  ) {
    val installed = component.getClientProperty(DRAG) as? WindowMoveListener
    val isUnchanged = isDragged == (installed != null)
    if (isUnchanged) {
      return
    }
    installed?.uninstallFrom(component)
    val next = WindowMoveListener(component).takeIf { isDragged }
    next?.installTo(component)
    component.putClientProperty(DRAG, next)
  }
}
