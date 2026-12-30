package com.avi12.intellijsvelte.ui.layout

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.awt.Component
import java.awt.Dimension
import java.awt.Insets
import javax.swing.JPanel
import javax.swing.border.AbstractBorder

private const val WIDE = 300
private const val PADDING = 5

/** A panel that is valid once it is laid out, as one on the screen is; a test has no window that makes one so. */
private class SettledPanel(
  layout: FlexLayout
) : JPanel(layout) {
  private var isSettled = false

  override fun isValid() = isSettled

  override fun invalidate() {
    isSettled = false
    super.invalidate()
  }

  override fun doLayout() {
    super.doLayout()
    isSettled = true
  }
}

private class Asked : JPanel() {
  var times = 0
  var tall = 10

  override fun getPreferredSize(): Dimension {
    times += 1
    return Dimension(tall, tall)
  }
}

class KeptSizesTest {
  private val child = Asked()
  private val layout = FlexLayout().apply { panel = styleOf(""""direction":"column"""") }
  private val panel = SettledPanel(layout).apply { add(child) }

  private fun settle() {
    panel.setSize(WIDE, WIDE)
    panel.doLayout()
  }

  private fun heightNow() = Measures().heightAt(panel, WIDE)

  @Test
  fun `a panel in which nothing changed answers the next pass without asking its children`() {
    settle()
    assertEquals(10, heightNow())
    child.times = 0
    assertEquals(10, heightNow())
    assertEquals(0, child.times)
  }

  @Test
  fun `a change below a panel is seen at once and after its layout`() {
    settle()
    heightNow()
    child.tall = 40
    child.invalidate()
    assertEquals(40, heightNow())
    settle()
    assertEquals(40, heightNow())
  }

  @Test
  fun `a caller that changes the size it got changes no later answer`() {
    settle()
    layout.measure(panel, WIDE, Measures()).height = 0
    assertEquals(10, heightNow())
  }

  @Test
  fun `a padding that follows the panel around makes another size of a panel that stays valid`() {
    var share = 0
    panel.border =
      object : AbstractBorder() {
        override fun getBorderInsets(
          c: Component?,
          insets: Insets
        ): Insets = insets.apply { set(share, 0, share, 0) }
      }
    settle()
    assertEquals(10, heightNow())
    share = PADDING
    assertTrue(panel.isValid)
    assertEquals(10 + 2 * PADDING, heightNow())
  }
}
