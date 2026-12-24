package com.avi12.intellijsvelte.ui.style.motion.blend

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.ui.style.effects.TransformStep
import java.awt.geom.AffineTransform
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.hypot
import kotlin.math.tan

private const val HALF_TURN = 180.0
private const val TURN = 360.0
private const val MATRIX_NUMBERS = 6

/**
 * Between two `transform` lists: step by step while they are of one kind, and from the first that is not as the one
 * matrix each comes to, taken apart into a move, a turn, a scale and a skew.
 */
internal object TransformBlend {
  fun blend(
    from: List<JsonValue>,
    to: List<JsonValue>,
    mix: Mix,
  ): JsonValue? {
    val (starts, ends) = Identity.fill(from, to) ?: return null
    val alike = starts.zip(ends).takeWhile { (start, end) -> JsonBlend.kindOf(start) == JsonBlend.kindOf(end) }
    val steps = alike.map { (start, end) -> step(start, end, mix) ?: return null }
    val isWhole = alike.size == starts.size
    if (isWhole) {
      return JsonArray(steps)
    }
    val start = matrixOf(starts.drop(alike.size)) ?: return null
    val end = matrixOf(ends.drop(alike.size)) ?: return null
    return JsonArray(steps + written(matrix(start, end, mix)))
  }

  private fun step(
    from: JsonValue,
    to: JsonValue,
    mix: Mix,
  ): JsonValue? {
    val isMatrix = JsonBlend.kindOf(from) == "matrix"
    if (!isMatrix) {
      return JsonBlend.blend("", from, to, mix)
    }
    val start = matrixOf(listOf(from)) ?: return null
    return written(matrix(start, matrixOf(listOf(to)) ?: return null, mix))
  }

  // A share of the box has no number here, so a list that holds one is no matrix
  private fun matrixOf(steps: List<JsonValue>): AffineTransform? {
    val whole = AffineTransform()
    for (step in steps) {
      whole.concatenate(TransformStep.of(step)?.let(::transformOf) ?: return null)
    }
    return whole
  }

  private fun transformOf(step: TransformStep): AffineTransform? =
    when (step) {
      is TransformStep.Translate -> {
        val isInPlane = step.x.isLength && step.y.isLength && step.z == 0.0
        AffineTransform.getTranslateInstance(step.x.amount, step.y.amount).takeIf { isInPlane }
      }

      is TransformStep.Scale -> {
        AffineTransform.getScaleInstance(step.x, step.y).takeIf { step.z == 1.0 }
      }

      is TransformStep.Rotate -> {
        AffineTransform.getRotateInstance(Math.toRadians(step.degrees))
      }

      is TransformStep.Skew -> {
        AffineTransform(1.0, tan(Math.toRadians(step.y)), tan(Math.toRadians(step.x)), 1.0, 0.0, 0.0)
      }

      is TransformStep.Matrix -> {
        step.values.takeIf { it.size == MATRIX_NUMBERS }?.let { AffineTransform(it.toDoubleArray()) }
      }

      // A step of space is no matrix of the plane
      is TransformStep.RotateAround, is TransformStep.Perspective, is TransformStep.Along -> {
        null
      }
    }

  private fun matrix(
    from: AffineTransform,
    to: AffineTransform,
    mix: Mix,
  ): AffineTransform {
    val isFlat = from.determinant == 0.0 || to.determinant == 0.0
    if (isFlat) {
      return to.takeIf { mix.isPastHalf } ?: from
    }
    val (start, end) = Parts.towards(Parts.of(from), Parts.of(to))
    return start.between(end, mix).matrix()
  }

  private fun written(matrix: AffineTransform): JsonValue {
    val numbers = DoubleArray(MATRIX_NUMBERS).also(matrix::getMatrix)
    return JsonObject(mapOf("kind" to JsonString("matrix"), "values" to JsonArray(numbers.map(::JsonNumber))))
  }

  /** A matrix taken apart as CSS Transforms does it in two dimensions. */
  private data class Parts(
    val x: Double,
    val y: Double,
    val scaleX: Double,
    val scaleY: Double,
    val degrees: Double,
    val rest: List<Double>,
  ) {
    fun between(
      to: Parts,
      mix: Mix,
    ) = Parts(
      mix.number(x, to.x),
      mix.number(y, to.y),
      mix.number(scaleX, to.scaleX),
      mix.number(scaleY, to.scaleY),
      mix.number(degrees, to.degrees),
      rest.zip(to.rest) { start, end -> mix.number(start, end) },
    )

    fun matrix(): AffineTransform {
      val whole = AffineTransform.getTranslateInstance(x, y)
      whole.concatenate(AffineTransform(rest.toDoubleArray()))
      whole.rotate(Math.toRadians(degrees))
      whole.scale(scaleX, scaleY)
      return whole
    }

    companion object {
      fun of(matrix: AffineTransform): Parts {
        val (first, second) = listOf(matrix.scaleX, matrix.shearY) to listOf(matrix.shearX, matrix.scaleY)
        val isMirrored = matrix.determinant < 0
        val isAcross = isMirrored && first[0] < second[1]
        val scaleX = hypot(first[0], first[1]) * (-1.0).takeIf { isAcross }.orOne()
        val scaleY = hypot(second[0], second[1]) * (-1.0).takeIf { isMirrored && !isAcross }.orOne()
        val turn = atan2(first[1] / scaleX, first[0] / scaleX)
        // What is left once the turn and the scale are taken out: the skew
        val rest = AffineTransform(matrix.scaleX, matrix.shearY, matrix.shearX, matrix.scaleY, 0.0, 0.0)
        rest.scale(1 / scaleX, 1 / scaleY)
        rest.rotate(-turn)
        val numbers = DoubleArray(MATRIX_NUMBERS).also(rest::getMatrix)
        return Parts(matrix.translateX, matrix.translateY, scaleX, scaleY, Math.toDegrees(turn), numbers.toList())
      }

      /** Both, so the turn between them is the short way round. */
      fun towards(
        from: Parts,
        to: Parts,
      ): Pair<Parts, Parts> {
        val isLongWay = abs(from.degrees - to.degrees) > HALF_TURN
        val isAhead = from.degrees > to.degrees
        val turned =
          from.degrees - TURN.takeIf { isLongWay && isAhead }.orZero() + TURN.takeIf { isLongWay && !isAhead }.orZero()
        return from.copy(degrees = turned) to to
      }

      private fun Double?.orOne() = this ?: 1.0

      private fun Double?.orZero() = this ?: 0.0
    }
  }
}
