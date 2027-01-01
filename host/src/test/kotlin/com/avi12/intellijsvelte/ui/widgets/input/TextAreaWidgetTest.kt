package com.avi12.intellijsvelte.ui.widgets.input

import com.avi12.intellijsvelte.projects.projectNamed
import com.avi12.intellijsvelte.ui.OnUiThread
import com.avi12.intellijsvelte.ui.WidgetContext
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import java.awt.event.ActionEvent
import java.awt.event.InputEvent
import java.awt.event.KeyEvent
import javax.swing.JTextArea
import javax.swing.KeyStroke

@ExtendWith(OnUiThread::class)
internal class TextAreaWidgetTest {
  private val widget = TextAreaWidget(WidgetContext(projectNamed("area"), emit = { _, _ -> }, notifyParent = {}))
  private val area = widget.control as JTextArea

  private fun press(modifiers: Int) {
    val name = area.inputMap.get(KeyStroke.getKeyStroke(KeyEvent.VK_TAB, modifiers))
    area.actionMap.get(name).actionPerformed(ActionEvent(area, ActionEvent.ACTION_PERFORMED, null))
  }

  @Test
  fun `Tab types nothing, also once the area was read only and the theme changed`() {
    area.text = "ab"
    area.isEditable = false
    area.isEditable = true
    area.updateUI()
    press(0)
    press(InputEvent.SHIFT_DOWN_MASK)
    assertEquals("ab", area.text)
  }
}
