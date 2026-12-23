package com.avi12.intellijsvelte.ui.layout.floats

import java.awt.Rectangle

/** What a child of a panel with floats asks, in pixels, its margins included. */
internal class FloatedBox(
  val floats: Side?,
  val clears: Set<Side>,
  /** How wide it is: a float's own width, or null for a child that fills what the floats leave. */
  val width: Int?,
  /** The narrowest a child that fills the room can be before it goes below the floats instead. */
  val least: Int,
  val heightAt: (width: Int) -> Int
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
    val side: FloatedBox.Side
  )

  private val floats = mutableListOf<Floated>()
  private var bottom = 0
  private var hasFlow = false

  /** How far down the children reach, the floats included. */
  val height: Int
    get() = maxOf(bottom, floats.maxOfOrNull { it.bounds.y + it.bounds.height } ?: 0)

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
    val (left, right) = bandAt(top, height)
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
    floats += Floated(bounds, side)
    return bounds
  }

  private fun placeInFlow(box: FloatedBox): Rectangle {
    val gapAbove = gap.takeIf { hasFlow } ?: 0
    val highest = maxOf(bottom + gapAbove, below(box.clears))
    val found = generateSequence(highest, ::nextBottom).firstNotNullOf { beside(box, it) }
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
    var width = box.width ?: (openRight - openLeft)
    var height = box.heightAt(width.coerceAtLeast(0))
    var band = bandAt(top, height)
    val isNarrowerBelow = box.width == null && band.second - band.first < width
    if (isNarrowerBelow) {
      width = band.second - band.first
      height = box.heightAt(width.coerceAtLeast(0))
      band = bandAt(top, height)
    }
    val isTooWide = band.second - band.first < (box.width ?: box.least)
    val isPuttingOff = isTooWide && nextBottom(top) != null
    if (isPuttingOff) {
      return null
    }
    return Rectangle(band.first, top, box.width ?: (band.second - band.first).coerceAtLeast(0), height)
  }

  // The highest place from `from` down with that much room between the floats, or below all of them
  private fun firstRoom(
    from: Int,
    width: Int,
    height: Int
  ): Int =
    generateSequence(from, ::nextBottom).firstOrNull { top ->
      val (left, right) = bandAt(top, height)
      right - left >= width
    } ?: generateSequence(from, ::nextBottom).last()

  // What the floats leave open between them from `top` down
  private fun bandAt(
    top: Int,
    height: Int
  ): Pair<Int, Int> {
    val beside = floats.filter { it.bounds.y < top + height.coerceAtLeast(1) && it.bounds.y + it.bounds.height > top }
    val left = beside.filter { it.side == FloatedBox.Side.LEFT }.maxOfOrNull { it.bounds.x + it.bounds.width } ?: 0
    val right = beside.filter { it.side == FloatedBox.Side.RIGHT }.minOfOrNull { it.bounds.x } ?: room
    return left to right
  }

  private fun nextBottom(top: Int): Int? = floats.map { it.bounds.y + it.bounds.height }.filter { it > top }.minOrNull()

  private fun below(sides: Set<FloatedBox.Side>): Int =
    floats.filter { it.side in sides }.maxOfOrNull { it.bounds.y + it.bounds.height } ?: 0
}
