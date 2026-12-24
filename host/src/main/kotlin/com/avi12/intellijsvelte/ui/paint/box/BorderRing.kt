package com.avi12.intellijsvelte.ui.paint.box

import com.avi12.intellijsvelte.ui.style.box.BySide
import java.awt.BasicStroke
import java.awt.Shape
import java.awt.geom.Area
import java.awt.geom.Path2D

/** The area a border takes around a box. */
internal object BorderRing {
  /** What of a ring one side takes. */
  fun within(
    shape: Shape,
    band: Shape
  ): Shape = Area(shape).apply { intersect(Area(band)) }

  /** What is between two shares of a border's width: the whole border from 0 to 1. */
  fun between(
    box: RoundedBox,
    widths: BySide<Double>,
    from: Double,
    to: Double
  ): Shape {
    val outer = box.inside(widths.map { it * from })
    val isEven = widths == BySide.all(widths.top)
    val isBent = !box.isRound && isEven
    if (isBent) {
      return bent(box, widths.top * from, widths.top * to)
    }
    val path = Path2D.Double(Path2D.WIND_EVEN_ODD)
    path.append(outer.shape(), false)
    path.append(box.inside(widths.map { it * to }).shape(), false)
    return path
  }

  // Along a curve that is no ellipse the line stays as wide as it is only when it is measured across it
  private fun bent(
    box: RoundedBox,
    from: Double,
    to: Double
  ): Shape {
    val outline = Area(box.shape())
    return edge(box, outline, to).apply { subtract(edge(box, outline, from)) }
  }

  private fun edge(
    box: RoundedBox,
    outline: Area,
    width: Double
  ): Area {
    val isMissing = width <= 0
    if (isMissing) {
      return Area()
    }
    val stroke = BasicStroke((width * 2).toFloat(), BasicStroke.CAP_BUTT, BasicStroke.JOIN_MITER)
    return Area(stroke.createStrokedShape(box.shape())).apply { intersect(outline) }
  }

  /** What is inside the border: the padding box, its corners as far from the outer ones as the border is wide. */
  fun insideOf(
    box: RoundedBox,
    widths: BySide<Double>
  ): Shape {
    val isEven = widths == BySide.all(widths.top)
    val isBent = !box.isRound && isEven && widths.top > 0
    if (isBent) {
      val outline = Area(box.shape())
      return Area(outline).apply { subtract(edge(box, outline, widths.top)) }
    }
    return box.inside(widths).shape()
  }
}
