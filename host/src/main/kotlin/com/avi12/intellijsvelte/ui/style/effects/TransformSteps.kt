package com.avi12.intellijsvelte.ui.style.effects

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.box.BoxArea
import com.avi12.intellijsvelte.ui.style.motion.path.MotionPath

private const val MATRIX_NUMBERS = 6
private const val MATRIX_3D_NUMBERS = 16
private const val PRESERVED = "preserve-3d"
private const val HIDDEN = "hidden"

/** One step of a transform: degrees for angles, factors for a scale, CSS pixels for a depth. */
internal sealed interface TransformStep {
  data class Translate(
    val x: Measure,
    val y: Measure,
    val z: Double = 0.0
  ) : TransformStep

  data class Scale(
    val x: Double,
    val y: Double,
    val z: Double = 1.0
  ) : TransformStep

  data class Rotate(
    val degrees: Double
  ) : TransformStep

  /** Around the axis from the middle to a point of space. */
  data class RotateAround(
    val x: Double,
    val y: Double,
    val z: Double,
    val degrees: Double
  ) : TransformStep

  data class Skew(
    val x: Double,
    val y: Double
  ) : TransformStep

  /** Six numbers in the plane, sixteen in space, column by column. */
  data class Matrix(
    val values: List<Double>
  ) : TransformStep

  /** How far the eye is, null being as far as it gets. */
  data class Perspective(
    val length: Double?
  ) : TransformStep

  /** `offset-path`: where the element is on it, which only its panel knows. */
  data class Along(
    val path: MotionPath
  ) : TransformStep

  companion object {
    /** One step as the style engine writes it, by its `kind`. */
    fun of(json: JsonValue): TransformStep? {
      fun number(
        key: String,
        default: Double = 0.0
      ) = json.member(key).doubleOrNull() ?: default
      return when (json.member("kind").stringOrNull()) {
        "translate", "translate3d" -> {
          Translate(
            Measure.of(json.member("x")) ?: return null,
            Measure.of(json.member("y")) ?: return null,
            number("z")
          )
        }

        "scale", "scale3d" -> {
          Scale(number("x"), number("y"), number("z", 1.0))
        }

        "rotate" -> {
          Rotate(number("degrees"))
        }

        "rotate3d" -> {
          RotateAround(number("x"), number("y"), number("z"), number("degrees"))
        }

        "skew" -> {
          Skew(number("x"), number("y"))
        }

        "perspective" -> {
          Perspective(json.member("length").doubleOrNull())
        }

        "matrix", "matrix3d" -> {
          matrix(json)
        }

        else -> {
          null
        }
      }
    }

    private fun matrix(json: JsonValue): Matrix? {
      val values = json.member("values").itemsOrEmpty().mapNotNull { it.doubleOrNull() }
      val isWhole = values.size == MATRIX_NUMBERS || values.size == MATRIX_3D_NUMBERS
      return Matrix(values).takeIf { isWhole }
    }
  }
}

/** `translate`, `rotate`, `scale` and `transform`, around the `transform-origin`. */
internal data class Transform(
  val steps: List<TransformStep> = emptyList(),
  val origin: Point = Point.CENTER,
  /** How far before the plane the origin is, in CSS pixels. */
  val depth: Double = 0.0,
  /** `transform-box`: what the origin and the shares are measured in. */
  val area: BoxArea = BoxArea.BORDER,
  /** Whether what is inside turns with the element in one space. */
  val isPreserved: Boolean = false,
  /** Whether the element does not show when it is turned away. */
  val isBackHidden: Boolean = false
) {
  val isNone: Boolean
    get() = steps.isEmpty()

  companion object {
    fun parse(json: JsonValue): Transform {
      fun stepsOf(key: String) = json.member(key).itemsOrEmpty().mapNotNull(TransformStep::of)
      // The order the web applies them in
      val single = listOf(StyleKey.TRANSLATE, StyleKey.ROTATE, StyleKey.SCALE).flatMap(::stepsOf)
      val steps = single + listOfNotNull(MotionPath.of(json)?.let(TransformStep::Along)) + stepsOf(StyleKey.TRANSFORM)
      val origin = json.member(StyleKey.TRANSFORM_ORIGIN)
      return Transform(
        steps = steps,
        origin = Point.of(origin),
        depth = origin.member("z").doubleOrNull() ?: 0.0,
        area = BoxArea.of(json.member(StyleKey.TRANSFORM_BOX)) ?: BoxArea.BORDER,
        isPreserved = json.member(StyleKey.TRANSFORM_STYLE).stringOrNull() == PRESERVED,
        isBackHidden = json.member(StyleKey.BACKFACE_VISIBILITY).stringOrNull() == HIDDEN
      )
    }
  }
}

/** `perspective` and `perspective-origin`: how far the eye is from what is inside an element, and where it looks at. */
internal data class Eye(
  val distance: Double,
  val origin: Point = Point.CENTER
) {
  companion object {
    fun parse(json: JsonValue): Eye? {
      val distance = json.member(StyleKey.PERSPECTIVE).doubleOrNull() ?: return null
      return Eye(distance, Point.of(json.member(StyleKey.PERSPECTIVE_ORIGIN)))
    }
  }
}
