package com.avi12.intellijsvelte.ui.widgets.canvas.commands

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.stringOrNull
import java.awt.geom.Point2D
import java.awt.geom.Rectangle2D

/** Reads one batch in order. A batch that ends early or holds the wrong kind of value is refused. */
internal class CommandReader(
  private val values: List<JsonValue>
) {
  private var at = 0

  fun hasNext(): Boolean = at < values.size

  fun op(): CanvasOp = CanvasOp.entries[int()]

  fun number(): Double = requireNotNull(next().doubleOrNull()) { "A number was expected at $at" }

  fun int(): Int = number().toInt()

  fun flag(): Boolean = int() != 0

  fun text(): String = requireNotNull(next().stringOrNull()) { "Text was expected at $at" }

  fun numbers(count: Int): DoubleArray = DoubleArray(count) { number() }

  fun point(): Point2D.Double = Point2D.Double(number(), number())

  /** A rectangle as its place and its size. */
  fun rect(): Rectangle2D.Double {
    val corner = point()
    return Rectangle2D.Double(corner.x, corner.y, number(), number())
  }

  private fun next(): JsonValue {
    val isPast = at >= values.size
    require(!isPast) { "The batch of drawing commands ends early" }
    return values[at++]
  }
}
