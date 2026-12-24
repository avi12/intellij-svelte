package com.avi12.intellijsvelte.ui.style.motion.blend

/** Where a value changes that has nothing between: half way. */
internal const val HALF_WAY = 0.5

/** How far a value is on its way (0 to 1; a curve may overshoot), and whether its colors mix in Oklab. */
internal data class Mix(
  val share: Double,
  val isOklab: Boolean = false,
) {
  val isPastHalf: Boolean
    get() = share >= HALF_WAY

  fun number(
    from: Double,
    to: Double,
  ): Double = from + (to - from) * share
}
