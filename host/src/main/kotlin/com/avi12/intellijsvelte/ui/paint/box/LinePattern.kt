package com.avi12.intellijsvelte.ui.paint.box

import com.avi12.intellijsvelte.ui.style.box.LineStyle
import java.awt.BasicStroke
import java.awt.Shape
import java.awt.geom.FlatteningPathIterator
import java.awt.geom.Line2D
import java.awt.geom.PathIterator
import java.awt.geom.Point2D
import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.roundToInt

private const val DASH_WIDTHS = 2.0
private const val THIN_DASH_WIDTHS = 3.0
private const val THIN_GAP_WIDTHS = 2.0
private const val THIN = 3.0
private const val FLATNESS = 0.2
private const val MITER_LIMIT = 10f
private const val COORDINATES = 6

/** A straight side of a border: its middle line, and how far a round dot at its end is from the corner. */
internal class Straight(
  private val fromX: Double,
  private val fromY: Double,
  private val toX: Double,
  private val toY: Double,
  private val half: Double
) {
  val length: Double
    get() = hypot(toX - fromX, toY - fromY)

  /** A line of dots starts with the middle of a dot, so it is shorter by half of one at each end. */
  fun shape(style: LineStyle): Shape {
    val isDotted = style == LineStyle.DOTTED
    if (!isDotted) {
      return Line2D.Double(fromX, fromY, toX, toY)
    }
    val across = half.takeIf { toX != fromX } ?: 0.0
    val down = half.takeIf { toY != fromY } ?: 0.0
    return Line2D.Double(fromX + across, fromY + down, toX - across, toY - down)
  }
}

/** The dashes or the dots of a line of one width, spread so that a whole number of them fits. */
internal class LinePattern(
  private val style: LineStyle,
  private val width: Double
) {
  private val isDotted = style == LineStyle.DOTTED
  private val isThin = !isDotted && width < THIN
  private val dash = width * (THIN_DASH_WIDTHS.takeIf { isThin } ?: DASH_WIDTHS)
  private val mark = width.takeIf { isDotted } ?: dash
  private val space = width * (THIN_GAP_WIDTHS.takeIf { isThin } ?: 1.0)

  /** Along a side: it starts and ends with a mark. */
  fun along(side: Straight): BasicStroke {
    val gaps = maxOf(1, floor((side.length - mark) / (mark + space) + ROUNDING).toInt())
    val gap = maxOf(SMALLEST_GAP, (side.length - mark * (gaps + 1)) / gaps)
    return stroke(mark, gap)
  }

  /** Around a closed line: it ends where it started. */
  fun around(outline: Shape): BasicStroke {
    val length = lengthOf(outline)
    val count = maxOf(1, (length / (mark + space)).roundToInt())
    return stroke(mark, maxOf(SMALLEST_GAP, length / count - mark))
  }

  // A round dot is a mark of no length with round ends
  private fun stroke(
    long: Double,
    gap: Double
  ): BasicStroke {
    if (isDotted) {
      val dots = floatArrayOf(0f, (long + gap).toFloat())
      return BasicStroke(width.toFloat(), BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND, MITER_LIMIT, dots, 0f)
    }
    val dashes = floatArrayOf(long.toFloat(), gap.toFloat())
    return BasicStroke(width.toFloat(), BasicStroke.CAP_BUTT, BasicStroke.JOIN_MITER, MITER_LIMIT, dashes, 0f)
  }

  companion object {
    private const val ROUNDING = 0.5
    private const val SMALLEST_GAP = 0.5

    fun lengthOf(outline: Shape): Double {
      val points = FlatteningPathIterator(outline.getPathIterator(null), FLATNESS)
      val at = DoubleArray(COORDINATES)
      val place = Point2D.Double()
      val start = Point2D.Double()
      var length = 0.0
      while (!points.isDone) {
        when (points.currentSegment(at)) {
          PathIterator.SEG_MOVETO -> {
            place.setLocation(at[0], at[1])
            start.setLocation(place)
          }

          PathIterator.SEG_CLOSE -> {
            length += place.distance(start)
            place.setLocation(start)
          }

          else -> {
            length += place.distance(at[0], at[1])
            place.setLocation(at[0], at[1])
          }
        }
        points.next()
      }
      return length
    }
  }
}
