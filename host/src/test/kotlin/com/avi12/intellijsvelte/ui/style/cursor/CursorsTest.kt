package com.avi12.intellijsvelte.ui.style.cursor

import com.avi12.intellijsvelte.projects.projectNamed
import com.avi12.intellijsvelte.ui.Tag
import com.avi12.intellijsvelte.ui.nodes.NodeRegistry
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.StyleApplier
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.awt.Cursor
import javax.swing.JButton
import javax.swing.JPanel

class CursorsTest {
  @Test
  fun `a part keeps its own cursor when its parent's is applied again`() {
    val panel = JPanel()
    val button = JButton()
    panel.add(button)

    Cursors.apply(panel, CursorKind.DEFAULT)
    Cursors.apply(button, CursorKind.POINTER)
    Cursors.apply(panel, CursorKind.DEFAULT)

    assertEquals(Cursor.HAND_CURSOR, button.cursor.type)
  }

  @Test
  fun `what is inside a button shows the button's cursor`() {
    val nodes = NodeRegistry(projectNamed("web")) { _, _, _ -> }
    nodes.create(1, Tag.BUTTON)
    nodes.create(2, Tag.LABEL)
    val button = checkNotNull(nodes[1])
    val label = checkNotNull(nodes[2])
    nodes.setChildren(button, listOf(label))

    button.style = Style(cursor = CursorKind.POINTER)
    StyleApplier.applyCursor(button)

    assertEquals(Cursor.HAND_CURSOR, label.component.cursor.type)
  }
}
