package com.avi12.intellijsvelte.ui.style.motion

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.StyleKey
import kotlin.math.abs

private const val CONTROL_POINTS = 4
private const val SEARCH_STEPS = 30
private const val POINT_COORDINATES = 2
private const val INNER_POINT_WEIGHT = 3

/** The key a `transition: all` line names. */
internal const val ALL_KEYS = "all"

/** A CSS timing function: the `cubic-bezier()` a change follows. */
internal data class Easing(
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
    /** The four control points as the wire writes them (`x1 y1 x2 y2`), or null when they are not four numbers. */
    fun of(points: List<Double>): Easing? = Easing(points).takeIf { points.size == CONTROL_POINTS }
  }
}

/** A CSS transition: how long a change takes after its delay, and the curve it follows. */
internal data class Transition(
  val millis: Double,
  val delayMillis: Double,
  val easing: Easing
) {
  /** How far along the change is, [elapsed] milliseconds after it started (the delay included). */
  fun progressAt(elapsed: Double): Double = easing.progress(((elapsed - delayMillis) / millis).coerceIn(0.0, 1.0))

  /** Whether the change is over, [elapsed] milliseconds after it started. */
  fun isDoneAt(elapsed: Double): Boolean = elapsed >= delayMillis + millis
}

/** What `transition` lists, by the style key it moves (or [ALL_KEYS]). */
internal data class Transitions(
  private val byKey: Map<String, Transition> = emptyMap()
) {
  val isEmpty: Boolean
    get() = byKey.isEmpty()

  /** The transition of [key]: its own line, else the `all` one. */
  fun of(key: String): Transition? = byKey[key] ?: byKey[ALL_KEYS]

  companion object {
    /** Reads the `transitions` lines (`<key> <ms> <x1> <y1> <x2> <y2> <delay>`); a line that is not that is skipped. */
    fun parse(json: JsonValue): Transitions =
      Transitions(
        json
          .member(StyleKey.TRANSITIONS)
          .itemsOrEmpty()
          .mapNotNull { line -> line.stringOrNull()?.let(::lineOf) }
          .toMap()
      )

    private fun lineOf(text: String): Pair<String, Transition>? {
      val (key, rest) = text.split(' ').let { it.first() to it.drop(1).map(String::toDoubleOrNull) }
      val numbers = rest.filterNotNull()
      val isWhole = numbers.size == rest.size && numbers.size == CONTROL_POINTS + 2
      val isMalformed = !isWhole || numbers.first() <= 0
      if (isMalformed) {
        return null
      }
      val easing = Easing.of(numbers.subList(1, 1 + CONTROL_POINTS)) ?: return null
      return key to Transition(numbers.first(), numbers.last(), easing)
    }
  }
}
