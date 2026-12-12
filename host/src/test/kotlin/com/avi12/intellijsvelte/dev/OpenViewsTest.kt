package com.avi12.intellijsvelte.dev

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertSame
import org.junit.jupiter.api.Test
import java.awt.Dimension
import javax.swing.BoxLayout
import javax.swing.JPanel
import javax.swing.JTextField

class OpenViewsTest {
  /** A picture whose size the code decides, as a swapped class does. */
  private class Picture : JPanel() {
    var side = 1

    override fun getPreferredSize() = Dimension(side, side)

    override fun getMaximumSize() = preferredSize
  }

  @Test
  fun `a view inside the IDE's own takes the new size, and keeps what is typed in it`() {
    val picture = Picture()
    val field = JTextField("typed")
    field.select(1, 3)
    val own = JPanel()
    own.layout = BoxLayout(own, BoxLayout.Y_AXIS)
    own.add(picture)
    own.add(field)
    val dialog = JPanel(null)
    dialog.add(own)
    own.setSize(200, 200)
    own.doLayout()
    assertEquals(1, picture.width)

    picture.side = 32
    redrawViews(listOf(dialog)) { it === own }
    own.doLayout()

    assertEquals(32, picture.width)
    assertSame(field, own.getComponent(1))
    assertEquals("yp", field.selectedText)
  }
}
