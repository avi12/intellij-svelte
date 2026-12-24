package com.avi12.intellijsvelte.ui.text.lines

/** How far a line stays from the left and the right side of its text. */
internal data class SideInsets(
  val left: Double,
  val right: Double
) {
  val total: Double
    get() = left + right
}

/** What is left of the width of a text beside what floats in its panel, in pixels from its top left. */
internal interface FreeRoom {
  /** What a line this tall keeps clear of when its top is at [top]. */
  fun insetsAt(
    top: Double,
    height: Double
  ): SideInsets

  /** The next height below [top] where a line may have more room, null when nothing floats there any more. */
  fun nextBelow(top: Double): Double?
}
