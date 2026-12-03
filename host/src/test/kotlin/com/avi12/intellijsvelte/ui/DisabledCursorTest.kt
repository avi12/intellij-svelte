package com.avi12.intellijsvelte.ui

import com.avi12.intellijsvelte.ui.style.DisabledCursor
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.awt.Cursor
import java.awt.event.MouseEvent
import javax.swing.JButton
import javax.swing.JPanel

class DisabledCursorTest {
  @Test
  fun `the parent wears a disabled child's cursor while the pointer is over it`() {
    val panel = JPanel()
    panel.cursor = Cursor.getDefaultCursor()
    val button = JButton()
    button.cursor = Cursor.getPredefinedCursor(Cursor.HAND_CURSOR)
    button.isEnabled = false
    panel.add(button)
    DisabledCursor.install(button)

    fun pointer(id: Int) = button.dispatchEvent(MouseEvent(button, id, 0, 0, 1, 1, 0, false))

    pointer(MouseEvent.MOUSE_ENTERED)
    assertEquals(Cursor.HAND_CURSOR, panel.cursor.type)
    pointer(MouseEvent.MOUSE_EXITED)
    assertEquals(Cursor.DEFAULT_CURSOR, panel.cursor.type)
  }
}
