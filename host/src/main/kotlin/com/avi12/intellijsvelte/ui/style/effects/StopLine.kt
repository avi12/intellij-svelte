package com.avi12.intellijsvelte.ui.style.effects

private const val ALPHA_MASK = 0xFF000000.toInt()
private const val RGB_MASK = 0xFFFFFF
private const val SMALLEST_STEP = 0.00001f

/** A gradient's colors at positions along its line, where 1 is the line's length; positions never go back. */
internal data class StopLine(
  val positions: List<Double>,
  val colors: List<Int>
) {
  val first: Double
    get() = positions.first()

  val span: Double
    get() = positions.last() - first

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
      scale: Double
    ): StopLine {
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
      return StopLine(placed.map { it ?: 0.0 }, colors(stops.map { it.color }))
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
