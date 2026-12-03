package com.avi12.intellijsvelte.ui

import com.avi12.intellijsvelte.ui.widgets.PressForwarding
import com.avi12.intellijsvelte.ui.widgets.StyledButton
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.awt.event.InputEvent
import java.awt.event.MouseEvent
import javax.swing.JLabel
import javax.swing.JPanel

class PressForwardingTest {
  @Test
  fun `a press on a nested child presses the button`() {
    val label = JLabel("title").apply { setBounds(0, 0, 80, 20) }
    val panel = JPanel(null).apply { setBounds(10, 10, 80, 20) }
    panel.add(label)
    val button = StyledButton().apply { setSize(100, 40) }
    button.layout = null
    button.add(panel)
    var presses = 0
    button.addActionListener { presses++ }
    PressForwarding.install(label)

    val gesture =
      listOf(
        MouseEvent.MOUSE_ENTERED to 0,
        MouseEvent.MOUSE_PRESSED to InputEvent.BUTTON1_DOWN_MASK,
        MouseEvent.MOUSE_RELEASED to 0
      )
    gesture.forEach { (id, modifiers) ->
      label.dispatchEvent(MouseEvent(label, id, 0, modifiers, 5, 5, 1, false, MouseEvent.BUTTON1))
    }

    assertEquals(1, presses)
  }
}
