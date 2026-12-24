package com.avi12.intellijsvelte.ui.style.effects

import kotlin.math.ln
import kotlin.math.pow
import kotlin.math.roundToInt

private const val ALPHA_MASK = 0xFF000000.toInt()
private const val RGB_MASK = 0xFFFFFF
private const val CHANNEL = 255
private const val SMALLEST_STEP = 0.00001f
private const val HALF = 0.5

/** How many straight lines stand for the curve a hint bends the colors along. */
private const val HINT_STEPS = 24
private val SHIFTS = listOf(24, 16, 8, 0)

/** The color [share] of the way from one to another, channel by channel. */
internal fun between(
  from: Int,
  to: Int,
  share: Double
): Int =
  SHIFTS.fold(0) { color, shift ->
    val low = from ushr shift and CHANNEL
    val high = to ushr shift and CHANNEL
    color or ((low + (high - low) * share).roundToInt() shl shift)
  }

/** A gradient's colors at positions along its line, where 1 is the line's length; positions never go back. */
internal data class StopLine(
  val positions: List<Double>,
  val colors: List<Int>
) {
  val first: Double
    get() = positions.first()

  val span: Double
    get() = positions.last() - first

  /** The same colors on a line at least as long as the gradient's, so a single hard edge has two sides. */
  fun widened(): StopLine =
    StopLine(
      listOf(minOf(0.0, first)) + positions + maxOf(1.0, positions.last()),
      listOf(colors.first()) + colors + colors.last()
    )

  /** The positions from 0 to 1 over the [span], each above the one before, as Java's gradients need them. */
  fun fractions(): FloatArray {
    val fractions = FloatArray(positions.size) { ((positions[it] - first) / span).toFloat() }
    for (index in 1 until fractions.size) {
      fractions[index] = maxOf(fractions[index], fractions[index - 1] + SMALLEST_STEP)
    }
    fractions[fractions.lastIndex] = minOf(fractions.last(), 1f)
    for (index in fractions.lastIndex - 1 downTo 0) {
      fractions[index] = minOf(fractions[index], fractions[index + 1] - SMALLEST_STEP)
    }
    return fractions
  }

  companion object {
    /** The positions CSS gives stops: the ends default to 0 and 1, the unplaced are spaced evenly. */
    fun of(
      stops: List<ColorStop>,
      length: Double,
      scale: Double,
      /** The color of the text, which `currentcolor` is. */
      current: Int = ALPHA_MASK
    ): StopLine {
      val line = Line(stops, placed(stops, length, scale), current)
      val points = line.points()
      return StopLine(points.map { it.first }, colors(points.map { it.second }))
    }

    private fun placed(
      stops: List<ColorStop>,
      length: Double,
      scale: Double
    ): List<Double> {
      val placed =
        stops
          .map { stop -> stop.position?.let { it.of(length, scale) / length } }
          .toMutableList()
      placed[0] = placed[0] ?: 0.0
      placed[placed.lastIndex] = placed.last() ?: 1.0
      var reached = Double.NEGATIVE_INFINITY
      for (index in placed.indices) {
        val position = placed[index] ?: continue
        reached = maxOf(reached, position)
        placed[index] = reached
      }
      var before = 0
      for (index in 1 until placed.size) {
        val end = placed[index] ?: continue
        val start = placed[before] ?: 0.0
        for (gap in before + 1 until index) {
          placed[gap] = start + (end - start) * (gap - before) / (index - before)
        }
        before = index
      }
      return placed.map { it ?: 0.0 }
    }

    // A browser fades to a clear color through the neighbor's hue, not through the black `transparent` is written as
    private fun colors(written: List<Int>): List<Int> =
      written.mapIndexed { index, color ->
        val isClear = color and ALPHA_MASK == 0
        val neighbor =
          listOfNotNull(written.getOrNull(index - 1), written.getOrNull(index + 1))
            .firstOrNull { it and ALPHA_MASK != 0 }
        neighbor?.takeIf { isClear }?.let { it and RGB_MASK } ?: color
      }
  }
}

/** The stops of a gradient where they are, before the colors between two of them are written out. */
private class Line(
  private val stops: List<ColorStop>,
  private val positions: List<Double>,
  private val current: Int
) {
  fun points(): List<Pair<Double, Int>> {
    val real = stops.indices.filter { !stops[it].isHint }
    return real.flatMapIndexed { order, index ->
      listOf(positions[index] to colorAt(index)) + real.getOrNull(order + 1)?.let { way(index, it) }.orEmpty()
    }
  }

  private fun colorAt(index: Int) = stops[index].color ?: current

  // What is between two stops, less the two themselves
  private fun way(
    from: Int,
    to: Int
  ): List<Pair<Double, Int>> {
    val start = positions[from]
    val length = positions[to] - start
    val colors = listOf(colorAt(from)) + stops[from].ramp + colorAt(to)
    val hint = (from + 1 until to).firstOrNull()?.let { (positions[it] - start) / length }
    val isStraight = hint == null && colors.size == 2
    val isNothing = length <= 0 || isStraight
    if (isNothing) {
      return emptyList()
    }
    // At an end the hint leaves no way to go: the color changes there at once
    val isAtStart = hint != null && hint <= 0
    if (isAtStart) {
      return listOf(start to colors.last())
    }
    val isAtEnd = hint != null && hint >= 1
    if (isAtEnd) {
      return listOf(start + length to colors.first())
    }
    val steps = maxOf(colors.size - 1, hint?.let { HINT_STEPS } ?: 0)
    return (1 until steps).map { step ->
      val share = step.toDouble() / steps
      start + length * share to colorOf(colors, bent(share, hint))
    }
  }

  // A hint says where the middle color is: the way there is bent so that it falls on it
  private fun bent(
    share: Double,
    hint: Double?
  ): Double {
    val middle = hint ?: return share
    return share.pow(ln(HALF) / ln(middle))
  }

  private fun colorOf(
    colors: List<Int>,
    share: Double
  ): Int {
    val place = share * (colors.size - 1)
    val index = place.toInt().coerceIn(0, colors.size - 2)
    return between(colors[index], colors[index + 1], place - index)
  }
}
