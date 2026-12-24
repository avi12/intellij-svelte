package com.avi12.intellijsvelte.ui.paint.effects

import com.avi12.intellijsvelte.ui.paint.box.BoxFrame
import com.avi12.intellijsvelte.ui.paint.layer.cut
import com.avi12.intellijsvelte.ui.paint.layer.layerOn
import com.avi12.intellijsvelte.ui.style.box.BoxArea
import java.awt.Dimension
import java.awt.Graphics2D
import java.awt.Rectangle
import java.awt.Shape
import java.awt.geom.Area
import javax.swing.JComponent
import kotlin.math.ceil

// Which of the corners, clockwise from the top left, are on the right and at the bottom
private val RIGHT_CORNERS = 1..2
private val BOTTOM_CORNERS = 2..3
private const val SEAM = 1

/**
 * Paints a component that fills its own box, less its corners. Only the corners are drawn apart, to be cut softly: the
 * rest goes straight to the screen, so its text stays as sharp as any other.
 */
internal class CornerCut(
  private val child: JComponent,
  private val frame: BoxFrame
) {
  private val bounds = child.bounds

  fun paint(g: Graphics2D) {
    val outline = frame.outline(BoxArea.BORDER)
    // Along a `border-shape` any part of the edge may be cut
    val corners = listOf(bounds).takeIf { frame.isShaped } ?: corners()
    val rest = Area(bounds)
    corners.forEach { rest.subtract(Area(withoutSeam(it))) }
    if (!rest.isEmpty) {
      within(g, rest)
    }
    corners.forEach { corner ->
      val layer = layerOn(g, corner)
      layer.fill { within(it, corner) }
      layer.cut(outline)
      layer.draw(g)
    }
  }

  // The part of a corner that nothing else paints
  private fun withoutSeam(corner: Rectangle): Rectangle {
    val left = SEAM.takeIf { corner.x > bounds.x } ?: 0
    val top = SEAM.takeIf { corner.y > bounds.y } ?: 0
    return Rectangle(corner.x + left, corner.y + top, corner.width - SEAM, corner.height - SEAM)
  }

  private fun within(
    g: Graphics2D,
    shape: Shape
  ) {
    val pen = g.create() as Graphics2D
    try {
      pen.clip(shape)
      ElementPainter.plain(pen, child)
    } finally {
      pen.dispose()
    }
  }

  // One pixel more than the cut, so no line shows between the parts where a pixel is not a whole one of the screen
  private fun sideOf(
    cut: Double,
    whole: Int
  ): Int = (ceil(cut).toInt() + SEAM).takeIf { cut > 0 }?.coerceAtMost(whole) ?: 0

  private fun corners(): List<Rectangle> {
    val sizes =
      frame.box.cuts.all.map { cut ->
        Dimension(sideOf(cut.x, bounds.width), sideOf(cut.y, bounds.height))
      }
    return sizes
      .mapIndexed { index, size ->
        val right = (bounds.width - size.width).takeIf { index in RIGHT_CORNERS } ?: 0
        val down = (bounds.height - size.height).takeIf { index in BOTTOM_CORNERS } ?: 0
        Rectangle(bounds.x + right, bounds.y + down, size.width, size.height)
      }.filter { !it.isEmpty }
  }
}
