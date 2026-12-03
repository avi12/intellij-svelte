package com.avi12.intellijsvelte.ui

import com.avi12.intellijsvelte.ui.widgets.overlay.PopupPlacement
import com.avi12.intellijsvelte.ui.widgets.overlay.popupLocation
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.awt.Dimension
import java.awt.Point
import java.awt.Rectangle

class PopupPlacementTest {
  private val window = Rectangle(0, 0, 800, 600)
  private val size = Dimension(300, 200)

  private fun place(
    anchor: Rectangle,
    placement: PopupPlacement = PopupPlacement.BOTTOM
  ) = popupLocation(anchor, size, window, placement)

  @Test
  fun `opens below the anchor and starts with it`() {
    assertEquals(Point(10, 30), place(Rectangle(10, 10, 40, 20)))
  }

  @Test
  fun `flips above and ends with the anchor near the far corner`() {
    assertEquals(Point(480, 360), place(Rectangle(740, 560, 40, 20)))
  }

  @Test
  fun `prefers the top when asked and there is room`() {
    assertEquals(Point(10, 100), place(Rectangle(10, 300, 40, 20), PopupPlacement.TOP))
  }

  @Test
  fun `never leaves the window`() {
    val tiny = Rectangle(0, 0, 200, 100)
    assertEquals(Point(0, 0), popupLocation(Rectangle(150, 50, 40, 20), size, tiny, PopupPlacement.BOTTOM))
  }
}
