package com.avi12.intellijsvelte.ui.layout.floats

import java.awt.Rectangle
import java.awt.Shape
import java.awt.geom.PathIterator
import java.awt.geom.Point2D
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.sqrt

/** From where to where something covers a row of pixels. */
internal data class RowReach(
  val left: Double,
  val right: Double
) {
  fun with(other: RowReach) = RowReach(minOf(left, other.left), maxOf(right, other.right))
}

/** How far a float reaches in each row of pixels of its box, when it is not the box itself that others keep clear of. */
internal class FloatOutline(
  /** For each row from the top of the box, or null where the float leaves it free. */
  private val rows: List<RowReach?>
) {
  /** How far it reaches in any of the rows from [top] on, or null when it leaves them all free. */
  fun reachBetween(
    top: Int,
    height: Int
  ): RowReach? {
    val from = top.coerceIn(0, rows.size)
    val to = (top + height.coerceAtLeast(1)).coerceIn(from, rows.size)
    return rows
      .subList(from, to)
      .filterNotNull()
      .reduceOrNull(RowReach::with)
  }

  /** The outline [margin] pixels further out, as far as the box of this width goes. */
  fun grown(
    margin: Double,
    width: Int
  ): FloatOutline {
    val reach = floor(margin).toInt()
    val grown =
      rows.indices.map { row ->
        (maxOf(0, row - reach)..minOf(rows.lastIndex, row + reach))
          .mapNotNull { other -> rows[other]?.let { aside(it, margin, other - row) } }
          .reduceOrNull(RowReach::with)
      }
    return FloatOutline(grown.map { it?.let { reached -> within(reached, width) } })
  }

  // How far a disk around each point of a row reaches in a row this far from it
  private fun aside(
    reach: RowReach,
    margin: Double,
    distance: Int
  ): RowReach {
    val by = sqrt(margin * margin - distance.toDouble() * distance)
    return RowReach(reach.left - by, reach.right + by)
  }

  private fun within(
    reach: RowReach,
    width: Int
  ): RowReach? =
    RowReach(reach.left.coerceAtLeast(0.0), reach.right.coerceAtMost(width.toDouble())).takeIf {
      it.left <
        it.right
    }

  companion object {
    private const val FLATNESS = 0.1

    /** The outline of [shape] in a box at the origin. */
    fun of(
      shape: Shape,
      box: Rectangle
    ): FloatOutline {
      val rows = arrayOfNulls<RowReach>(box.height)
      for ((from, to) in edgesOf(shape)) {
        val upper = minOf(from.y, to.y)
        val lower = maxOf(from.y, to.y)
        val first = floor(upper).toInt().coerceAtLeast(0)
        val last = (ceil(lower).toInt() - 1).coerceAtMost(box.height - 1)
        for (i in first..last) {
          val reach = spanOf(from, to, maxOf(upper, i.toDouble()), minOf(lower, i + 1.0))
          rows[i] = rows[i]?.with(reach) ?: reach
        }
      }
      return FloatOutline(rows.toList()).grown(0.0, box.width)
    }

    // Where an edge is between two heights
    private fun spanOf(
      from: Point2D,
      to: Point2D,
      top: Double,
      bottom: Double
    ): RowReach {
      val isLevel = from.y == to.y
      if (isLevel) {
        return RowReach(minOf(from.x, to.x), maxOf(from.x, to.x))
      }

      fun at(height: Double) = from.x + (to.x - from.x) * (height - from.y) / (to.y - from.y)
      return RowReach(minOf(at(top), at(bottom)), maxOf(at(top), at(bottom)))
    }

    private fun edgesOf(shape: Shape): List<Pair<Point2D, Point2D>> {
      val edges = mutableListOf<Pair<Point2D, Point2D>>()
      val at = DoubleArray(2)
      var start: Point2D = Point2D.Double()
      var last = start
      val path = shape.getPathIterator(null, FLATNESS)
      while (!path.isDone) {
        val kind = path.currentSegment(at)
        val isMove = kind == PathIterator.SEG_MOVETO
        val next = start.takeIf { kind == PathIterator.SEG_CLOSE } ?: Point2D.Double(at[0], at[1])
        if (isMove) {
          start = next
        } else {
          edges += last to next
        }
        last = next
        path.next()
      }
      return edges
    }
  }
}
