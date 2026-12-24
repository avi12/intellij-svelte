package com.avi12.intellijsvelte.ui.paint.box

import com.avi12.intellijsvelte.ui.style.box.BorderLine
import com.avi12.intellijsvelte.ui.style.box.Borders
import com.avi12.intellijsvelte.ui.style.box.BySide
import com.avi12.intellijsvelte.ui.style.box.LineStyle
import java.awt.Color
import java.awt.Graphics2D
import java.awt.RenderingHints
import java.awt.Shape

private const val THIRD = 3.0
private const val HALF = 0.5
private const val LEFT_SIDE = 3
private const val THINNEST_DOUBLE = 3.0

internal fun widthsOf(borders: Borders): BySide<Double> {
  fun width(line: BorderLine) = lineWidth(line.width).toDouble().takeIf { line.isDrawn } ?: 0.0
  return BySide(width(borders.top), width(borders.right), width(borders.bottom), width(borders.left))
}

/** Draws the lines around a box, each side in its own style, width and color. */
internal class BorderPainter(
  private val pen: Graphics2D,
  private val box: RoundedBox,
  private val borders: Borders,
  private val colorOf: (BorderLine) -> Color
) {
  private val widths = widthsOf(borders)
  private val sides = SideShapes(box.rectangle, box.inside(widths).rectangle)

  fun paint() {
    pen.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON)
    pen.setRenderingHint(RenderingHints.KEY_STROKE_CONTROL, RenderingHints.VALUE_STROKE_PURE)
    if (borders.isUniform) {
      uniform(borders.top)
      return
    }
    // Sides of one color are one shape, so no edge shows where they meet
    val drawn = borders.sides.filter { it.isDrawn }
    val isOneShape = drawn.all { it.style == LineStyle.SOLID && it.color == drawn.first().color }
    if (isOneShape) {
      drawn.firstOrNull()?.let { filled(ring(0.0, 1.0), colorOf(it)) }
      return
    }
    borders.sides.forEachIndexed { index, line ->
      if (line.isDrawn) {
        side(index, line)
      }
    }
  }

  private fun uniform(line: BorderLine) {
    if (!line.isDrawn) {
      return
    }
    when (line.style) {
      LineStyle.DASHED, LineStyle.DOTTED -> {
        patterned(line)
      }

      LineStyle.INSET, LineStyle.OUTSET, LineStyle.GROOVE, LineStyle.RIDGE -> {
        borders.sides.indices.forEach { index ->
          side(index, line)
        }
      }

      LineStyle.DOUBLE -> {
        doubled(line, null)
      }

      else -> {
        filled(ring(0.0, 1.0), colorOf(line))
      }
    }
  }

  // One side alone: what of the whole ring is between the two lines from the outer to the inner corners
  private fun side(
    index: Int,
    line: BorderLine
  ) {
    val band = sides.bandOf(index)
    val color = colorOf(line)
    when (line.style) {
      LineStyle.DASHED, LineStyle.DOTTED -> {
        clipped(band) { sidePattern(index, line) }
      }

      LineStyle.DOUBLE -> {
        doubled(line, band)
      }

      LineStyle.INSET, LineStyle.OUTSET, LineStyle.GROOVE, LineStyle.RIDGE -> {
        val (outer, inside) = halvesOf(line.style, color, isTopOrLeft = index == 0 || index == LEFT_SIDE)
        filled(BorderRing.within(ring(0.0, HALF), band), outer)
        filled(BorderRing.within(ring(HALF, 1.0), band), inside)
      }

      else -> {
        filled(BorderRing.within(ring(0.0, 1.0), band), color)
      }
    }
  }

  private fun doubled(
    line: BorderLine,
    band: Shape?
  ) {
    val thinnest = widths.map { it }.let { minOf(it.top, it.right, it.bottom, it.left) }
    val isTooThin = band == null && thinnest < THINNEST_DOUBLE
    val single = listOf(ring(0.0, 1.0)).takeIf { isTooThin }
    val rings = single ?: listOf(ring(0.0, 1 / THIRD), ring(2 / THIRD, 1.0))
    rings.forEach { filled(band?.let { limits -> BorderRing.within(it, limits) } ?: it, colorOf(line)) }
  }

  // The part of the border between two shares of its width
  private fun ring(
    from: Double,
    to: Double
  ): Shape = BorderRing.between(box, widths, from, to)

  private fun patterned(line: BorderLine) {
    val width = widths.top
    pen.color = colorOf(line)
    val isStraight = box.isSquare
    if (isStraight) {
      borders.sides.indices.forEach { index -> clipped(sides.bandOf(index)) { sidePattern(index, line) } }
      return
    }
    val middle = box.inside(widths.map { it / 2 }).shape()
    val pattern = LinePattern(line.style, width)
    pen.stroke = pattern.around(middle)
    clipped(ring(0.0, 1.0)) { pen.draw(middle) }
  }

  // A straight side starts and ends with a whole dash; a rounded one takes its part of the pattern all round
  private fun sidePattern(
    index: Int,
    line: BorderLine
  ) {
    val width = listOf(widths.top, widths.right, widths.bottom, widths.left)[index]
    val pattern = LinePattern(line.style, width)
    pen.color = colorOf(line)
    if (box.isSquare) {
      val along = sides.middleOf(index, width)
      pen.stroke = pattern.along(along)
      pen.draw(along.shape(line.style))
      return
    }
    val middle = box.inside(widths.map { it / 2 }).shape()
    pen.stroke = pattern.around(middle)
    pen.draw(middle)
  }

  private fun filled(
    shape: Shape,
    color: Color
  ) {
    pen.color = color
    pen.fill(shape)
  }

  private fun clipped(
    shape: Shape,
    draw: () -> Unit
  ) {
    val before = pen.clip
    pen.clip(shape)
    draw()
    pen.clip = before
  }
}
