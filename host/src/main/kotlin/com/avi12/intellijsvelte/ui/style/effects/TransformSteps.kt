package com.avi12.intellijsvelte.ui.style.effects

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.StyleKey

private const val MATRIX_NUMBERS = 6

/** One step of a transform: degrees for angles, factors for a scale. */
internal sealed interface TransformStep {
  data class Translate(
    val x: Measure,
    val y: Measure
  ) : TransformStep

  data class Scale(
    val x: Double,
    val y: Double
  ) : TransformStep

  data class Rotate(
    val degrees: Double
  ) : TransformStep

  data class Skew(
    val x: Double,
    val y: Double
  ) : TransformStep

  data class Matrix(
    val values: List<Double>
  ) : TransformStep

  companion object {
    fun parse(text: String?): TransformStep? {
      val words = text?.split(' ') ?: return null
      val rest = words.drop(1)
      val numbers = rest.mapNotNull(String::toDoubleOrNull)
      val (first, second) = numbers + listOf(0.0, 0.0)
      return when (words.first()) {
        "translate" -> {
          val across = Measure.parse(rest.getOrNull(0)) ?: return null
          Translate(across, Measure.parse(rest.getOrNull(1)) ?: return null)
        }

        "scale" -> {
          Scale(first, second)
        }

        "rotate" -> {
          Rotate(first)
        }

        "skew" -> {
          Skew(first, second)
        }

        "matrix" -> {
          numbers.takeIf { it.size == MATRIX_NUMBERS }?.let(::Matrix)
        }

        else -> {
          null
        }
      }
    }
  }
}

/** `translate`, `rotate`, `scale` and `transform`, around the `transform-origin`. */
internal data class Transform(
  val steps: List<TransformStep> = emptyList(),
  val origin: Point = Point.CENTER
) {
  val isNone: Boolean
    get() = steps.isEmpty()

  companion object {
    fun parse(json: JsonValue): Transform {
      // The order the web applies them in
      val keys = listOf(StyleKey.TRANSLATE, StyleKey.ROTATE, StyleKey.SCALE, StyleKey.TRANSFORM)
      val steps =
        keys.flatMap { key ->
          json.member(key).itemsOrEmpty().mapNotNull { TransformStep.parse(it.stringOrNull()) }
        }
      val origin = json.member(StyleKey.TRANSFORM_ORIGIN).stringOrNull()
      return Transform(steps, Point.parse(origin, Point.CENTER))
    }
  }
}
