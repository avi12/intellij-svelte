package com.avi12.intellijsvelte.ui.interaction.selection

import com.avi12.intellijsvelte.ui.OnUiThread
import com.avi12.intellijsvelte.ui.style.UserSelect
import com.avi12.intellijsvelte.ui.widgets.OverflowTooltipLabel
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import java.awt.event.MouseAdapter
import java.awt.event.MouseEvent
import javax.swing.JEditorPane

@ExtendWith(OnUiThread::class)
class TextSelectionTest {
  private fun textOf(pane: JEditorPane): String {
    pane.selectAll()
    return pane.selectedText.orEmpty().trim()
  }

  @Test
  fun `the text of a label can be selected, its own angle brackets included`() {
    val label = OverflowTooltipLabel()
    label.text = "List<String> & more"
    assertNull(label.selectablePane())

    TextSelection.apply(label, UserSelect.TEXT)
    assertEquals("List<String> & more", textOf(checkNotNull(label.selectablePane())))
    label.text = "<b>"
    assertEquals("<b>", textOf(checkNotNull(label.selectablePane())))
    label.text = "<html>one <b>two</b>"
    assertEquals("one two", textOf(checkNotNull(label.selectablePane())))
    assertEquals("<html>one <b>two</b>", label.text)

    TextSelection.apply(label, UserSelect.AUTO)
    assertNull(label.selectablePane())
  }

  @Test
  fun `a click selects the whole text with all`() {
    val label = OverflowTooltipLabel()
    label.text = "abc"
    TextSelection.apply(label, UserSelect.ALL)
    val pane = checkNotNull(label.selectablePane())
    pane.setSize(80, 20)
    pane.dispatchEvent(MouseEvent(pane, MouseEvent.MOUSE_RELEASED, 0, 0, 1, 1, 1, false, MouseEvent.BUTTON1))
    assertEquals("abc", pane.selectedText.trim())
  }

  @Test
  fun `an HTML pane with none selects nothing until it may again`() {
    val pane = JEditorPane("text/plain", "abc")
    val native = pane.caret
    TextSelection.apply(pane, UserSelect.NONE)
    TextSelection.apply(pane, UserSelect.NONE)
    pane.selectAll()
    assertNull(pane.selectedText)

    TextSelection.apply(pane, UserSelect.AUTO)
    assertTrue(pane.caret === native)
    pane.selectAll()
    assertEquals("abc", pane.selectedText)
  }

  @Test
  fun `a label whose text can be selected still hears the mouse`() {
    val label = OverflowTooltipLabel()
    var isHovered = false
    label.addMouseListener(
      object : MouseAdapter() {
        override fun mouseEntered(event: MouseEvent) {
          isHovered = true
        }
      }
    )
    TextSelection.apply(label, UserSelect.TEXT)
    val pane = checkNotNull(label.selectablePane())
    pane.dispatchEvent(MouseEvent(pane, MouseEvent.MOUSE_ENTERED, 0, 0, 1, 1, 0, false))
    assertTrue(isHovered)
  }
}
