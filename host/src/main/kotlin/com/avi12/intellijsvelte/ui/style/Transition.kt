package com.avi12.intellijsvelte.ui.style

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import kotlin.math.abs

private const val CONTROL_POINTS = 4
private const val SEARCH_STEPS = 30
private const val POINT_COORDINATES = 2
private const val INNER_POINT_WEIGHT = 3

/** A CSS transition: how long a change takes, and the `cubic-bezier()` it follows. */
internal data class Transition(
  val millis: Double,
  private val points: List<Double>
) {
  /** How far along the change is, once [time] (0 to 1) of its duration has passed. */
  fun progress(time: Double): Double {
    val (first, second) = points.chunked(POINT_COORDINATES)
    val (x1, y1) = first
    val (x2, y2) = second
    // The curve gives time and progress for a parameter, so the parameter of this time is searched for
    var low = 0.0
    var high = 1.0
    repeat(SEARCH_STEPS) {
      val middle = (low + high) / 2
      val isBeforeTime = bezier(middle, x1, x2) < time
      if (isBeforeTime) {
        low = middle
      } else {
        high = middle
      }
    }
    return bezier((low + high) / 2, y1, y2).takeUnless { abs(time - 1) < Double.MIN_VALUE } ?: 1.0
  }

  private fun bezier(
    at: Double,
    first: Double,
    second: Double
  ): Double {
    val rest = 1 - at
    return INNER_POINT_WEIGHT * rest * at * (rest * first + at * second) + at * at * at
  }

  companion object {
    fun parse(json: JsonValue): Transition? {
      val millis = json.member(StyleKey.TRANSITION_DURATION).doubleOrNull() ?: return null
      val points =
        json.member(StyleKey.TRANSITION_EASING).itemsOrEmpty().mapNotNull { it.stringOrNull()?.toDoubleOrNull() }
      return Transition(millis, points).takeIf { millis > 0 && points.size == CONTROL_POINTS }
    }
  }
}
