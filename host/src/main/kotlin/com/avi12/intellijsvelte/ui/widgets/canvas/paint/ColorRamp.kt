package com.avi12.intellijsvelte.ui.widgets.canvas.paint

import java.awt.Color
import kotlin.math.roundToInt

private const val STEPS = 1024
private const val ALPHA_SHIFT = 24
private const val RED_SHIFT = 16
private const val GREEN_SHIFT = 8

/** The colors of a gradient's stops, worked out once and then looked up. */
internal class ColorRamp(
  stops: List<Pair<Float, Color>>
) {
  private val colors: IntArray

  init {
    val sorted = stops.sortedBy { it.first }
    colors = IntArray(STEPS) { colorOfStops(sorted, it.toFloat() / (STEPS - 1)) }
  }

  /** The color at [share] of the way, from 0 to 1, as ARGB. */
  fun at(share: Double): Int = colors[(share * (STEPS - 1)).roundToInt().coerceIn(0, STEPS - 1)]

  private fun colorOfStops(
    stops: List<Pair<Float, Color>>,
    place: Float
  ): Int {
    val after = stops.indexOfFirst { it.first > place }
    val isPast = after < 0
    if (isPast) {
      return stops.lastOrNull()?.second?.rgb ?: 0
    }
    val (end, next) = stops[after]
    val (start, previous) = stops.getOrNull(after - 1) ?: return next.rgb
    val share = (place - start) / (end - start)

    fun mix(
      from: Int,
      to: Int
    ) = (from + (to - from) * share).roundToInt()
    return (mix(previous.alpha, next.alpha) shl ALPHA_SHIFT) or
      (mix(previous.red, next.red) shl RED_SHIFT) or
      (mix(previous.green, next.green) shl GREEN_SHIFT) or
      mix(previous.blue, next.blue)
  }
}
