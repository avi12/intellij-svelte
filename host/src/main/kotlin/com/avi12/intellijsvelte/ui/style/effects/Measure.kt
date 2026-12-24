package com.avi12.intellijsvelte.ui.style.effects

import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.ui.style.length.Length
import com.avi12.intellijsvelte.ui.style.length.LengthBasis

/** A length in CSS pixels, a share (0 to 1) of what it is measured against, or a calculation of both. */
internal data class Measure(
  val amount: Double,
  val isShare: Boolean,
  private val calculation: Length? = null
) {
  /** Whether it is so many pixels whatever it is measured against. */
  val isLength: Boolean
    get() = !isShare && calculation == null

  /** The length in pixels, [scale] being the size of a CSS pixel. */
  fun of(
    whole: Double,
    scale: Double
  ): Double =
    calculation?.let { it.on(LengthBasis(whole, scale)) ?: 0.0 } ?: (amount * (whole.takeIf { isShare } ?: scale))

  companion object {
    val ZERO = Measure(0.0, isShare = false)
    val HALF = Measure(0.5, isShare = true)

    /** `{amount, isShare}`, or the text of a calculation, as the style engine writes it. */
    fun of(json: JsonValue): Measure? {
      if (json !is JsonObject) {
        return Length.of(json)?.let { Measure(0.0, isShare = false, it) }
      }
      val amount = json.member("amount").doubleOrNull() ?: return null
      return Measure(amount, json.member("isShare").booleanOrNull() ?: false)
    }
  }
}

/** A point of a box, as `x y`. */
internal data class Point(
  val x: Measure,
  val y: Measure
) {
  companion object {
    val TOP_LEFT = Point(Measure.ZERO, Measure.ZERO)
    val CENTER = Point(Measure.HALF, Measure.HALF)

    /** `{x, y}`, [fallback] where a side is not written. */
    fun of(
      json: JsonValue,
      fallback: Point = CENTER
    ): Point = Point(Measure.of(json.member("x")) ?: fallback.x, Measure.of(json.member("y")) ?: fallback.y)
  }
}
