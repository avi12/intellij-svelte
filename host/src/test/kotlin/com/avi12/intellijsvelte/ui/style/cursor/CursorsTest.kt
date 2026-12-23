package com.avi12.intellijsvelte.ui.style.cursor

import com.avi12.intellijsvelte.projects.projectNamed
import com.avi12.intellijsvelte.ui.Tag
import com.avi12.intellijsvelte.ui.nodes.NodeRegistry
import com.avi12.intellijsvelte.ui.style.Interaction
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.StyleApplier
import com.avi12.intellijsvelte.ui.style.UserSelect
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

  @Test
  fun `a cursor is AWT's own, or a drawn one that AWT's closest stands in for`() {
    for (kind in CursorKind.entries) {
      val isDrawn = kind.hotSpot != null
      val type = Cursors.of(kind).type
      assertEquals(true, type == kind.awtType || (isDrawn && type == Cursor.CUSTOM_CURSOR), kind.wireName)
    }
  }

  @Test
  fun `text that can be selected shows the text cursor, unless another is asked for`() {
    val nodes = NodeRegistry(projectNamed("web")) { _, _, _ -> }
    nodes.create(1, Tag.LABEL)
    val label = checkNotNull(nodes[1])
    label.style = Style(interaction = Interaction(userSelect = UserSelect.TEXT))
    StyleApplier.applyCursor(label)
    assertEquals(Cursor.TEXT_CURSOR, label.component.cursor.type)

    label.style = label.style.copy(cursor = CursorKind.POINTER)
    StyleApplier.applyCursor(label)
    assertEquals(Cursor.HAND_CURSOR, label.component.cursor.type)
  }
}
