package com.avi12.intellijsvelte.ui.interaction.scroll

import com.avi12.intellijsvelte.ui.style.Anchoring
import com.avi12.intellijsvelte.ui.style.ScrollStyle
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import java.awt.Dimension
import javax.swing.BoxLayout
import javax.swing.JPanel
import javax.swing.SwingUtilities

private const val ROW = 60
private const val ROWS = 12

/** Lays itself and what is in it out as Swing does for one on the screen, with no window around it. */
private class LaidOutArea(
  content: JPanel
) : ScrollArea(content) {
  fun layOut() = synchronized(treeLock) { validateTree() }
}

class ScrollLayoutTest {
  private lateinit var area: LaidOutArea
  private lateinit var content: JPanel

  private fun onUi(step: () -> Unit) = SwingUtilities.invokeAndWait(step)

  private fun row() =
    JPanel().apply {
      preferredSize = Dimension(100, ROW)
      maximumSize = Dimension(Int.MAX_VALUE, ROW)
      minimumSize = preferredSize
    }

  private fun top(): Int {
    var place = 0
    onUi { place = area.viewport.viewPosition.y }
    return place
  }

  @BeforeEach
  fun open() =
    onUi {
      content = JPanel()
      content.layout = BoxLayout(content, BoxLayout.Y_AXIS)
      repeat(ROWS) { content.add(row()) }
      area = LaidOutArea(content)
      area.border = null
      area.setSize(200, 200)
      area.layOut()
    }

  @Test
  fun `an element that is styled as the target opens the pane there, by its style alone`() {
    assertEquals(0, top())
    onUi { ScrollItems.set(content.getComponent(5) as JPanel, ScrollStyle(isInitialTarget = true)) }
    onUi { area.layOut() }
    assertEquals(5 * ROW, top())
  }

  @Test
  fun `a pane the user scrolled stays where it is when a target comes later`() {
    onUi { area.verticalScrollBar.value = 30 }
    onUi { ScrollItems.set(content.getComponent(5) as JPanel, ScrollStyle(isInitialTarget = true)) }
    onUi { area.layOut() }
    assertEquals(30, top())
  }

  @Test
  fun `a layout that grows what is above keeps the element in place`() {
    onUi {
      area.scrollBy(ScrollStyle(anchoring = Anchoring.AUTO))
      area.verticalScrollBar.value = 4 * ROW
    }
    onUi {
      content.add(row(), 0)
      content.revalidate()
      area.layOut()
    }
    assertEquals(5 * ROW, top())
  }
}
