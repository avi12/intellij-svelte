package com.avi12.intellijsvelte.ui.style.cursor

import java.awt.Cursor
import java.awt.event.MouseAdapter
import java.awt.event.MouseEvent
import javax.swing.JComponent

/**
 * Swing ignores the cursor of a disabled component, where CSS shows it. While the pointer is over one, its parent
 * wears the cursor for it.
 */
internal object DisabledCursor : MouseAdapter() {
  private const val PARENTS_OWN = "intellijSvelte.cursorBeforeDisabledChild"

  fun install(control: JComponent) = control.addMouseListener(this)

  override fun mouseEntered(event: MouseEvent) {
    val control = event.component as? JComponent ?: return
    val parent = control.parent as? JComponent ?: return
    val isIgnoredBySwing = !control.isEnabled && control.isCursorSet
    if (isIgnoredBySwing) {
      control.putClientProperty(PARENTS_OWN, parent.cursor)
      parent.cursor = control.cursor
    }
  }

  override fun mouseExited(event: MouseEvent) {
    val control = event.component as? JComponent ?: return
    val before = control.getClientProperty(PARENTS_OWN) as? Cursor ?: return
    control.parent?.cursor = before
    control.putClientProperty(PARENTS_OWN, null)
  }
}
