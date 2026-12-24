package com.avi12.intellijsvelte.ui.layout.floats

import java.awt.Dimension
import java.awt.Rectangle
import kotlin.math.ceil
import kotlin.math.floor

/** What a child of a panel with floats asks, in pixels, its margins included. */
internal class FloatedBox(
  val floats: Side?,
  val clears: Set<Side>,
  /** How wide it is: a float's own width, or null for a child that fills what the floats leave. */
  val width: Int?,
  /** The narrowest a child that fills the room can be before it goes below the floats instead. */
  val least: Int,
  val heightAt: (width: Int) -> Int,
  /** What a float of this size keeps free of, or null when it is all of its box. */
  val outlineAt: (size: Dimension) -> FloatOutline? = { null }
) {
  enum class Side { LEFT, RIGHT }
}

/**
 * `float` and `clear`: floats go to their side as high as they fit, and every other child goes below the one before it,
 * beside the floats, or under them where it is too wide for the room they leave.
 */
internal class FloatPlacer(
  private val room: Int,
  private val gap: Int = 0
) {
  private class Floated(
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

  private val floats = mutableListOf<Floated>()
  private var bottom = 0
  private var hasFlow = false

  /** How far down the children reach, the floats included. */
  val height: Int
    get() = maxOf(bottom, floats.maxOfOrNull { it.end } ?: 0)

  fun place(box: FloatedBox): Rectangle {
    val side = box.floats
    return when {
      side == null -> placeInFlow(box)
      else -> placeFloat(box, side)
    }
  }

  private fun placeFloat(
    box: FloatedBox,
    side: FloatedBox.Side
  ): Rectangle {
    val width = box.width ?: room
    val height = box.heightAt(width)
    // No float is higher than one before it
    val highest = floats.lastOrNull()?.bounds?.y ?: 0
    val top = firstRoom(maxOf(bottom, highest, below(box.clears)), width, height)
    val (left, right) = bandAt(top, height, isBoxes = true)
    val bounds =
      Rectangle(
        when {
          side == FloatedBox.Side.LEFT -> left
          else -> right - width
        },
        top,
        width,
        height
      )
    floats += Floated(bounds, side, box.outlineAt(bounds.size))
    return bounds
  }

  private fun placeInFlow(box: FloatedBox): Rectangle {
    val gapAbove = gap.takeIf { hasFlow } ?: 0
    val highest = maxOf(bottom + gapAbove, below(box.clears))
    val found = generateSequence(highest, ::nextPlace).firstNotNullOf { beside(box, it) }
    bottom = found.y + found.height
    hasFlow = true
    return found
  }

  // The child at this height, or null when the floats there leave too little room and end somewhere below
  private fun beside(
    box: FloatedBox,
    top: Int
  ): Rectangle? {
    val (openLeft, openRight) = bandAt(top, 1)
    val width = box.width ?: (openRight - openLeft)
    val widest = Rectangle(openLeft, top, width, box.heightAt(width.coerceAtLeast(0)))
    // What fills the room gets taller as it gets narrower, and may so reach where there is less room still
    val narrowed =
      generateSequence(widest) { before ->
        val (left, right) = bandAt(top, before.height)
        val narrower = box.width ?: minOf(before.width, right - left)
        val isSettled = narrower == before.width && left == before.x
        Rectangle(left, top, narrower, box.heightAt(narrower.coerceAtLeast(0))).takeUnless { isSettled }
      }
    val held = narrowed.take(MOST_ATTEMPTS).last()
    val (left, right) = bandAt(top, held.height)
    val isTooWide = right - left < (box.width ?: box.least)
    val isPuttingOff = isTooWide && nextBottom(top) != null
    if (isPuttingOff) {
      return null
    }
    return Rectangle(left, top, held.width.coerceAtLeast(0), held.height)
  }

  // The highest place from `from` down with that much room between the floats, or below all of them
  private fun firstRoom(
    from: Int,
    width: Int,
    height: Int
  ): Int =
    generateSequence(from, ::nextBottom).firstOrNull { top ->
      val (left, right) = bandAt(top, height, isBoxes = true)
      right - left >= width
    } ?: generateSequence(from, ::nextBottom).last()

  // What the floats leave open between them from `top` down; floats keep clear of each other's boxes, not outlines
  private fun bandAt(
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

  private fun nextBottom(top: Int): Int? = floats.map { it.end }.filter { it > top }.minOrNull()

  // Beside an outline there may be room before the float ends
  private fun nextPlace(top: Int): Int? {
    val isBesideOutline = floats.any { it.outline != null && it.bounds.y <= top && top < it.end }
    return (top + 1).takeIf { isBesideOutline } ?: nextBottom(top)
  }

  private fun below(sides: Set<FloatedBox.Side>): Int = floats.filter { it.side in sides }.maxOfOrNull { it.end } ?: 0

  private companion object {
    /** How often a child that fills the room is made narrower before it is taken as it is. */
    const val MOST_ATTEMPTS = 8
  }
}
