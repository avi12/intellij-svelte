package com.avi12.intellijsvelte.ui.layout.floats

import java.awt.Dimension
import java.awt.Rectangle

/** What a child of a panel with floats asks, in pixels, its margins included. */
internal class FloatedBox(
  val float: SideFloat?,
  val clears: Set<Side>,
  /** How wide it is: a float's own width, or null for a child that fills what the floats leave. */
  val width: Int?,
  /** The narrowest a child that fills the room can be before it goes below the floats instead. */
  val least: Int,
  val heightAt: (width: Int) -> Int,
  /** How tall a text is at a height between floats when its lines go around them, null for a child that is one box. */
  val flowingAt: ((bands: FloatBands, top: Int) -> Int)? = null
) {
  enum class Side { LEFT, RIGHT }
}

/** What a child that floats asks beside its size. */
internal class SideFloat(
  val side: FloatedBox.Side,
  /** What others keep clear of when it has this size, or null when it is all of its box. */
  val outlineAt: (size: Dimension) -> FloatOutline?
)

/**
 * `float` and `clear`: floats go to their side as high as they fit, and every other child goes below the one before it,
 * beside the floats, or under them where it is too wide for the room they leave.
 */
internal class FloatPlacer(
  private val room: Int,
  private val gap: Int = 0
) {
  /** The floats placed so far. */
  var bands = FloatBands(room)
    private set
  private var bottom = 0
  private var hasFlow = false

  /** How far down the children reach, the floats included. */
  val height: Int
    get() = maxOf(bottom, bands.height)

  fun place(box: FloatedBox): Rectangle = box.float?.let { placeFloat(box, it) } ?: placeInFlow(box)

  private fun placeFloat(
    box: FloatedBox,
    float: SideFloat
  ): Rectangle {
    val width = box.width ?: room
    val height = box.heightAt(width)
    // No float is higher than one before it
    val top = firstRoom(maxOf(bottom, bands.lastTop, bands.below(box.clears)), width, height)
    val (left, right) = bands.openAt(top, height, isBoxes = true)
    val bounds =
      Rectangle(
        when {
          float.side == FloatedBox.Side.LEFT -> left
          else -> right - width
        },
        top,
        width,
        height
      )
    bands = bands.with(Floated(bounds, float.side, float.outlineAt(bounds.size)))
    return bounds
  }

  private fun placeInFlow(box: FloatedBox): Rectangle {
    val gapAbove = gap.takeIf { hasFlow } ?: 0
    val highest = maxOf(bottom + gapAbove, bands.below(box.clears))
    val flowed = box.flowingAt?.invoke(bands, highest)?.let { Rectangle(0, highest, room, it) }
    val found = flowed ?: generateSequence(highest, bands::nextPlace).firstNotNullOf { beside(box, it) }
    bottom = found.y + found.height
    hasFlow = true
    return found
  }

  // The child at this height, or null when the floats there leave too little room and end somewhere below
  private fun beside(
    box: FloatedBox,
    top: Int
  ): Rectangle? {
    val (openLeft, openRight) = bands.openAt(top, 1)
    val width = box.width ?: (openRight - openLeft)
    val widest = Rectangle(openLeft, top, width, box.heightAt(width.coerceAtLeast(0)))
    // What fills the room gets taller as it gets narrower, and may so reach where there is less room still
    val narrowed =
      generateSequence(widest) { before ->
        val (left, right) = bands.openAt(top, before.height)
        val narrower = box.width ?: minOf(before.width, right - left)
        val isSettled = narrower == before.width && left == before.x
        Rectangle(left, top, narrower, box.heightAt(narrower.coerceAtLeast(0))).takeUnless { isSettled }
      }
    val held = narrowed.take(MOST_ATTEMPTS).last()
    val (left, right) = bands.openAt(top, held.height)
    val isTooWide = right - left < (box.width ?: box.least)
    val isPuttingOff = isTooWide && bands.nextEnd(top) != null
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
    generateSequence(from, bands::nextEnd).firstOrNull { top ->
      val (left, right) = bands.openAt(top, height, isBoxes = true)
      right - left >= width
    } ?: generateSequence(from, bands::nextEnd).last()

  private companion object {
    /** How often a child that fills the room is made narrower before it is taken as it is. */
    const val MOST_ATTEMPTS = 8
  }
}
