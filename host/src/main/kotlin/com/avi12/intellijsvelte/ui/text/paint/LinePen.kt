package com.avi12.intellijsvelte.ui.text.paint

import com.avi12.intellijsvelte.ui.style.text.TextLineStyle
import java.awt.BasicStroke
import java.awt.Color
import java.awt.Graphics2D
import java.awt.RenderingHints
import java.awt.geom.Line2D
import java.awt.geom.Path2D
import kotlin.math.ceil

private const val DASH = 3f
private const val DASH_GAP = 2f
private const val DOT = 0.01f
private const val DOT_STEP = 2f
private const val WAVE_STEP = 2.0

/** Draws one line of a decoration, from one place to another at one height. */
internal class LinePen(
  private val color: Color,
  private val shape: LineShape
) {
  /** [top] is the upper edge of the line. */
  fun draw(
    g: Graphics2D,
    from: Double,
    to: Double,
    top: Double
  ) {
    val isEmpty = to <= from
    if (isEmpty) {
      return
    }
    val pen = g.create() as Graphics2D
    try {
      pen.color = color
      pen.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON)
      pen.setRenderingHint(RenderingHints.KEY_STROKE_CONTROL, RenderingHints.VALUE_STROKE_PURE)
      pen.stroke = stroke()
      val half = shape.thickness / 2
      val isWavy = shape.style == TextLineStyle.WAVY
      if (isWavy) {
        pen.draw(wave(from, to, top + half, top + shape.depth - half))
        return
      }
      pen.draw(Line2D.Double(from, top + half, to, top + half))
      val isDouble = shape.style == TextLineStyle.DOUBLE
      if (isDouble) {
        pen.draw(Line2D.Double(from, top + shape.depth - half, to, top + shape.depth - half))
      }
    } finally {
      pen.dispose()
    }
  }

  private fun stroke(): BasicStroke {
    val width = shape.thickness.toFloat()
    return when (shape.style) {
      TextLineStyle.DASHED -> {
        BasicStroke(
          width,
          BasicStroke.CAP_BUTT,
          BasicStroke.JOIN_MITER,
          1f,
          floatArrayOf(width * DASH, width * DASH_GAP),
          0f
        )
      }

      // Round ends of no length are dots
      TextLineStyle.DOTTED -> {
        BasicStroke(width, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND, 1f, floatArrayOf(DOT, width * DOT_STEP), 0f)
      }

      else -> {
        BasicStroke(width, BasicStroke.CAP_BUTT, BasicStroke.JOIN_ROUND)
      }
    }
  }

  // Up and down between two heights, in curves
  private fun wave(
    from: Double,
    to: Double,
    high: Double,
    low: Double
  ): Path2D {
    val step = shape.thickness * WAVE_STEP
    val middle = (high + low) / 2
    val path = Path2D.Double()
    path.moveTo(from, middle)
    val count = ceil((to - from) / step).toInt()
    repeat(count) { index ->
      val start = from + index * step
      val end = (start + step).coerceAtMost(to)
      // A curve reaches half way to its control point
      val turn = 2 * (high.takeIf { index % 2 == 0 } ?: low) - middle
      path.quadTo((start + end) / 2, turn, end, middle)
    }
    return path
  }
}
