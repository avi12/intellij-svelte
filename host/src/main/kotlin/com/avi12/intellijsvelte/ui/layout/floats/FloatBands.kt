package com.avi12.intellijsvelte.ui.layout.floats

import java.awt.Rectangle
import kotlin.math.ceil
import kotlin.math.floor

/** A float in its place, with the outline others follow when it is not its box. */
internal class Floated(
  val bounds: Rectangle,
  val side: FloatedBox.Side,
  val outline: FloatOutline?
) {
  val end: Int
    get() = bounds.y + bounds.height

  fun reachIn(
    top: Int,
    height: Int,
    isBox: Boolean
  ): RowReach? {
    val isBeside = bounds.y < top + height.coerceAtLeast(1) && end > top
    return when {
      !isBeside -> null
      isBox || outline == null -> RowReach(0.0, bounds.width.toDouble())
      else -> outline.reachBetween(top - bounds.y, height)
    }
  }
}

/** What floats leave open between them in a panel [room] pixels wide. */
internal class FloatBands(
  private val room: Int,
  private val floats: List<Floated> = emptyList()
) {
  /** How far down the floats reach. */
  val height: Int
    get() = floats.maxOfOrNull { it.end } ?: 0

  /** The top of the last float, above which no later one goes. */
  val lastTop: Int
    get() = floats.lastOrNull()?.bounds?.y ?: 0

  fun with(float: Floated) = FloatBands(room, floats + float)

  /** From where to where it is open from [top] down; floats keep clear of each other's boxes, not outlines. */
  fun openAt(
    top: Int,
    height: Int,
    isBoxes: Boolean = false
  ): Pair<Int, Int> {
    var left = 0
    var right = room
    for (float in floats) {
      val reach = float.reachIn(top, height, isBoxes) ?: continue
      when (float.side) {
        FloatedBox.Side.LEFT -> left = maxOf(left, float.bounds.x + ceil(reach.right).toInt())
        FloatedBox.Side.RIGHT -> right = minOf(right, float.bounds.x + floor(reach.left).toInt())
      }
    }
    return left to right
  }

  /** Where the next float below [top] ends, null when none does. */
  fun nextEnd(top: Int): Int? = floats.map { it.end }.filter { it > top }.minOrNull()

  /** The next height below [top] with more room: beside an outline there may be some before the float ends. */
  fun nextPlace(top: Int): Int? {
    val isBesideOutline = floats.any { it.outline != null && it.bounds.y <= top && top < it.end }
    return (top + 1).takeIf { isBesideOutline } ?: nextEnd(top)
  }

  fun below(sides: Set<FloatedBox.Side>): Int = floats.filter { it.side in sides }.maxOfOrNull { it.end } ?: 0
}
