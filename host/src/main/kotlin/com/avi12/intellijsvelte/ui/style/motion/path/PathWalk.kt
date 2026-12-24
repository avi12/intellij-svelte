package com.avi12.intellijsvelte.ui.style.motion.path

import java.awt.Shape
import java.awt.geom.PathIterator
import java.awt.geom.Point2D
import kotlin.math.atan2

private const val FLATNESS = 0.05

/** A place on a way, and the direction the way has there, in degrees clockwise from the right. */
internal data class WayPlace(
  val x: Double,
  val y: Double,
  val degrees: Double
)

private class Stretch(
  val from: Point2D.Double,
  val to: Point2D.Double
) {
  val length = from.distance(to)
  val degrees: Double
    get() = Math.toDegrees(atan2(to.y - from.y, to.x - from.x))

  fun at(distance: Double): WayPlace {
    val share = (distance / length).takeIf { length > 0 } ?: 0.0
    return WayPlace(from.x + (to.x - from.x) * share, from.y + (to.y - from.y) * share, degrees)
  }
}

/** The outline of a shape as a way to walk: how long it is, and where so many pixels along it are. */
internal class PathWalk(
  shape: Shape
) {
  private val stretches = ArrayList<Stretch>()
  private var isClosed = false

  /** How long the way is, in pixels. */
  val length: Double

  init {
    read(shape.getPathIterator(null, FLATNESS))
    length = stretches.sumOf { it.length }
  }

  private fun read(outline: PathIterator) {
    val numbers = DoubleArray(2)
    var start = Point2D.Double()
    var pen = Point2D.Double()
    while (!outline.isDone) {
      val command = outline.currentSegment(numbers)
      val to = Point2D.Double(numbers.first(), numbers.last())
      when (command) {
        PathIterator.SEG_MOVETO -> {
          start = to
          isClosed = false
        }

        PathIterator.SEG_CLOSE -> {
          add(pen, start)
          isClosed = true
        }

        else -> {
          add(pen, to)
        }
      }
      pen = start.takeIf { command == PathIterator.SEG_CLOSE } ?: to
      outline.next()
    }
  }

  private fun add(
    from: Point2D.Double,
    to: Point2D.Double
  ) {
    val isPoint = from == to
    if (!isPoint) {
      stretches += Stretch(from, to)
    }
  }

  /** The place [distance] pixels along; a closed way goes round, an open one stops at its ends. Null for no way at all. */
  fun at(distance: Double): WayPlace? {
    val isEmpty = length <= 0
    if (isEmpty) {
      return null
    }
    var rest = distance.mod(length).takeIf { isClosed } ?: distance.coerceIn(0.0, length)
    for (stretch in stretches) {
      val isHere = rest < stretch.length
      if (isHere) {
        return stretch.at(rest)
      }
      rest -= stretch.length
    }
    return stretches.last().let { it.at(it.length) }
  }
}
