package com.avi12.intellijsvelte.ui.style.effects

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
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
    /** One step as the style engine writes it, by its `kind`. */
    fun of(json: JsonValue): TransformStep? {
      fun number(key: String) = json.member(key).doubleOrNull() ?: 0.0
      return when (json.member("kind").stringOrNull()) {
        "translate" -> {
          Translate(
            Measure.of(json.member("x")) ?: return null,
            Measure.of(json.member("y")) ?: return null
          )
        }

        "scale" -> {
          Scale(number("x"), number("y"))
        }

        "rotate" -> {
          Rotate(number("degrees"))
        }

        "skew" -> {
          Skew(number("x"), number("y"))
        }

        "matrix" -> {
          json
            .member("values")
            .itemsOrEmpty()
            .mapNotNull { it.doubleOrNull() }
            .takeIf {
              it.size ==
                MATRIX_NUMBERS
            }?.let(::Matrix)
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
          json.member(key).itemsOrEmpty().mapNotNull(TransformStep::of)
        }
      val origin = json.member(StyleKey.TRANSFORM_ORIGIN)
      return Transform(steps, Point.of(origin))
    }
  }
}
