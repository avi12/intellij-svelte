package com.avi12.intellijsvelte.ui.paint.box

import java.awt.geom.Path2D
import java.awt.geom.Rectangle2D
import kotlin.math.abs

/** The four sides of a border: the area each takes and the line down its middle, from the top clockwise. */
internal class SideShapes(
  private val box: Rectangle2D,
  private val inside: Rectangle2D
) {
  fun middleOf(
    index: Int,
    width: Double
  ): Straight {
    val area = box
    val half = width / 2
    return when (index) {
      0 -> Straight(area.minX, area.minY + half, area.maxX, area.minY + half, half)
      1 -> Straight(area.maxX - half, area.minY, area.maxX - half, area.maxY, half)
      2 -> Straight(area.minX, area.maxY - half, area.maxX, area.maxY - half, half)
      else -> Straight(area.minX + half, area.minY, area.minX + half, area.maxY, half)
    }
  }

  // The four-sided area one side takes, as far in as the middle so that rounded corners are shared
  fun bandOf(index: Int): Path2D {
    val outer = box
    val reach = Reach(inside, minOf(inside.width, inside.height) / 2)
    val corners =
      listOf(
        outer.minX to outer.minY,
        outer.maxX to outer.minY,
        outer.maxX to outer.maxY,
        outer.minX to outer.maxY
      )
    val deep = reach.corners(corners)
    val next = (index + 1) % corners.size
    val path = Path2D.Double()
    path.moveTo(corners[index].first, corners[index].second)
    path.lineTo(corners[next].first, corners[next].second)
    path.lineTo(deep[next].first, deep[next].second)
    path.lineTo(deep[index].first, deep[index].second)
    path.closePath()
    return path
  }
}

/** Where the lines that part two sides end: through the inner corner, on to the middle of the box. */
private class Reach(
  private val inside: Rectangle2D,
  private val depth: Double
) {
  fun corners(outer: List<Pair<Double, Double>>): List<Pair<Double, Double>> {
    val inner =
      listOf(
        inside.minX to inside.minY,
        inside.maxX to inside.minY,
        inside.maxX to inside.maxY,
        inside.minX to inside.maxY
      )
    return outer.zip(inner) { from, to -> further(from, to) }
  }

  private fun further(
    from: Pair<Double, Double>,
    to: Pair<Double, Double>
  ): Pair<Double, Double> {
    val across = to.first - from.first
    val down = to.second - from.second
    val longest = maxOf(abs(across), abs(down))
    val isPoint = longest == 0.0
    if (isPoint) {
      return to
    }
    // Two sides of different widths meet on the line through both corners
    val share = depth / longest
    val isOneSided = across == 0.0 || down == 0.0
    return to.takeIf { isOneSided } ?: (to.first + across * share to to.second + down * share)
  }
}
