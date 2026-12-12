package com.avi12.intellijsvelte.ui.style.motion

import com.avi12.intellijsvelte.ui.style.effects.BackgroundSize
import com.avi12.intellijsvelte.ui.style.effects.Measure
import com.avi12.intellijsvelte.ui.style.effects.Point
import com.avi12.intellijsvelte.ui.style.effects.TransformStep

/**
 * Between two values of the effects. A list shorter than the other is filled with what does nothing, as on the web;
 * null says the two cannot blend (different functions, pixels against a share).
 */
internal object Interpolation {
  fun number(
    from: Double,
    to: Double,
    share: Double
  ): Double = from + (to - from) * share

  fun point(
    from: Point,
    to: Point,
    share: Double
  ): Point =
    Point(
      measure(from.x, to.x, share) ?: to.x.takeIf { share >= HALF_WAY } ?: from.x,
      measure(from.y, to.y, share) ?: to.y.takeIf { share >= HALF_WAY } ?: from.y
    )

  fun size(
    from: BackgroundSize,
    to: BackgroundSize,
    share: Double
  ): BackgroundSize {
    val nearest = to.takeIf { share >= HALF_WAY } ?: from
    val isFromBackgroundSizeSides = from !is BackgroundSize.Sides || to !is BackgroundSize.Sides
    if (isFromBackgroundSizeSides) {
      return nearest
    }
    val width = side(from.width, to.width, share)
    val height = side(from.height, to.height, share)
    return BackgroundSize.Sides(width, height)
  }

  fun steps(
    from: List<TransformStep>,
    to: List<TransformStep>,
    share: Double
  ): List<TransformStep>? =
    List(maxOf(from.size, to.size)) { index ->
      val start = from.getOrNull(index) ?: identity(to[index])
      val end = to.getOrNull(index) ?: identity(from[index])
      step(start, end, share) ?: return null
    }

  // `auto` on one side only has no number to start from
  private fun side(
    from: Measure?,
    to: Measure?,
    share: Double
  ): Measure? {
    val nearest = to.takeIf { share >= HALF_WAY } ?: from
    val isFromToMissing = from == null || to == null
    if (isFromToMissing) {
      return nearest
    }
    return measure(from, to, share) ?: nearest
  }

  // A zero has no unit, so it takes the other side's
  private fun measure(
    from: Measure,
    to: Measure,
    share: Double
  ): Measure? {
    val isSameUnit = from.isShare == to.isShare
    val hasZero = from.amount == 0.0 || to.amount == 0.0
    val isHasZeroDifferent = !isSameUnit && !hasZero
    if (isHasZeroDifferent) {
      return null
    }
    val isShare = to.isShare.takeIf { from.amount == 0.0 } ?: from.isShare
    return Measure(number(from.amount, to.amount, share), isShare)
  }

  private fun identity(step: TransformStep): TransformStep =
    when (step) {
      is TransformStep.Translate -> TransformStep.Translate(Measure.ZERO, Measure.ZERO)
      is TransformStep.Scale -> TransformStep.Scale(1.0, 1.0)
      is TransformStep.Rotate -> TransformStep.Rotate(0.0)
      is TransformStep.Skew -> TransformStep.Skew(0.0, 0.0)
      is TransformStep.Matrix -> TransformStep.Matrix(listOf(1.0, 0.0, 0.0, 1.0, 0.0, 0.0))
    }

  private fun step(
    from: TransformStep,
    to: TransformStep,
    share: Double
  ): TransformStep? =
    when (from) {
      is TransformStep.Translate -> {
        (to as? TransformStep.Translate)?.let { end ->
          val across = measure(from.x, end.x, share) ?: return null
          TransformStep.Translate(across, measure(from.y, end.y, share) ?: return null)
        }
      }

      is TransformStep.Scale -> {
        (to as? TransformStep.Scale)?.let {
          TransformStep.Scale(number(from.x, it.x, share), number(from.y, it.y, share))
        }
      }

      is TransformStep.Rotate -> {
        (to as? TransformStep.Rotate)?.let { TransformStep.Rotate(number(from.degrees, it.degrees, share)) }
      }

      is TransformStep.Skew -> {
        (to as? TransformStep.Skew)?.let {
          TransformStep.Skew(number(from.x, it.x, share), number(from.y, it.y, share))
        }
      }

      is TransformStep.Matrix -> {
        (to as? TransformStep.Matrix)?.let { end ->
          TransformStep.Matrix(from.values.zip(end.values) { start, stop -> number(start, stop, share) })
        }
      }
    }
}
