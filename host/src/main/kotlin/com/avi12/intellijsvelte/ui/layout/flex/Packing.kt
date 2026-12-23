package com.avi12.intellijsvelte.ui.layout.flex

/** How the space that is left along an axis is shared out, in the direction things flow. */
internal enum class Distribution { START, CENTER, END, SPACE_BETWEEN, SPACE_AROUND, SPACE_EVENLY, STRETCH }

/** The space before the first thing, and the space added between each two. */
internal data class Spacing(
  val before: Double = 0.0,
  val between: Double = 0.0
)

/** A [Distribution], and whether it may push things past the start where nothing can reach them. */
internal data class Packing(
  val distribution: Distribution = Distribution.START,
  val isUnsafe: Boolean = false
) {
  /** Shares [free] pixels out between [count] things. Below zero, only an unsafe packing moves them off the start. */
  fun spacing(
    free: Int,
    count: Int
  ): Spacing {
    val isOverflowing = free < 0
    val isMoved = !isOverflowing || isUnsafe
    val space = free.toDouble()
    return when (distribution) {
      Distribution.CENTER -> Spacing(before = space / 2).takeIf { isMoved }
      Distribution.END -> Spacing(before = space).takeIf { isMoved }
      Distribution.SPACE_BETWEEN -> Spacing(between = space / (count - 1)).takeIf { count > 1 && !isOverflowing }
      Distribution.SPACE_AROUND -> (space / count).let { Spacing(it / 2, it) }.takeIf { !isOverflowing }
      Distribution.SPACE_EVENLY -> (space / (count + 1)).let { Spacing(it, it) }.takeIf { !isOverflowing }
      Distribution.START, Distribution.STRETCH -> null
    } ?: Spacing()
  }
}
