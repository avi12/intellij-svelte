package com.avi12.intellijsvelte.ui.layout

/** What one child asks along the main axis of a line, its margins included in [margin] (pixels). */
internal data class Segment(
  val preferred: Int,
  val minimum: Int,
  val weight: Double,
  val margin: Int
)

/**
 * The length of each segment's slot (margins excluded) in a line [available] pixels long. Spare space goes to the
 * weighted segments; a shortfall is taken from each in proportion to how far it can shrink, as CSS flex does, so a
 * line one pixel short costs one pixel and nothing drops to its minimum.
 */
internal fun fitLine(
  segments: List<Segment>,
  available: Int
): List<Int> {
  val spare = available - segments.sumOf { it.preferred + it.margin }
  val isShort = spare < 0
  val shares =
    if (isShort) {
      val slack = segments.map { (it.preferred - it.minimum).coerceAtLeast(0).toDouble() }
      apportion(minOf(-spare, slack.sum().toInt()), slack).map { -it }
    } else {
      apportion(spare, segments.map { it.weight })
    }
  return segments.mapIndexed { index, segment -> segment.preferred + shares[index] }
}

/** Splits [total] pixels in proportion to [parts]; the whole numbers add up to [total] unless every part is zero. */
private fun apportion(
  total: Int,
  parts: List<Double>
): List<Int> {
  val sum = parts.sum()
  val isUnshared = sum <= 0.0
  if (isUnshared) {
    return parts.map { 0 }
  }
  val ends = parts.runningReduce(Double::plus).map { Math.round(total * it / sum).toInt() }
  return ends.mapIndexed { index, end -> end - (ends.getOrNull(index - 1) ?: 0) }
}
