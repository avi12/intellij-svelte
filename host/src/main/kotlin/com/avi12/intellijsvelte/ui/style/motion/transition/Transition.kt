package com.avi12.intellijsvelte.ui.style.motion.transition

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.motion.PartKey
import com.avi12.intellijsvelte.ui.style.motion.timing.Easing

private const val ALLOW_DISCRETE = "allow-discrete"

private const val KEY_SEPARATOR = ','

/** A CSS transition: how long a change takes after its delay, the curve it follows, and whether it waits for a jump. */
internal data class Transition(
  val millis: Double,
  val delayMillis: Double,
  val easing: Easing,
  val isDiscreteAllowed: Boolean = false
) {
  /** How long it takes with its delay; nothing moves when that is no time. */
  val whole: Double
    get() = millis.coerceAtLeast(0.0) + delayMillis

  /** How far along the change is, [elapsed] milliseconds after it started (the delay included). */
  fun progressAt(elapsed: Double): Double {
    val time = elapsed - delayMillis
    val isBefore = time < 0
    val share =
      if (isBefore) {
        0.0
      } else {
        (time / millis).takeUnless(Double::isNaN)?.coerceAtMost(1.0) ?: 1.0
      }
    return easing.progress(share, isBefore)
  }

  /** Whether the change is over, [elapsed] milliseconds after it started. */
  fun isDoneAt(elapsed: Double): Boolean = elapsed >= whole
}

/** What `transition` lists: the later line of a style key wins, and a line may move them all. */
internal data class Transitions(
  private val lines: List<Pair<String, Transition>> = emptyList()
) {
  val isEmpty: Boolean
    get() = lines.isEmpty()

  /** The transition of [key], or null when it changes at once. */
  fun of(key: String): Transition? {
    val all = PartKey.allBeside(key)
    return lines.lastOrNull { it.first == key || it.first == all }?.second
  }

  companion object {
    /**
     * Reads the `transitions` lines, `<key>[,<key>...] <ms> <easing words> <delay> [allow-discrete]`; a line that is
     * not that is skipped.
     */
    fun parse(json: JsonValue): Transitions =
      Transitions(json.member(StyleKey.TRANSITIONS).stringsOrEmpty().flatMap(::lineOf))

    private fun lineOf(text: String): List<Pair<String, Transition>> {
      val isDiscreteAllowed = text.endsWith(" $ALLOW_DISCRETE")
      val words = text.removeSuffix(" $ALLOW_DISCRETE").split(' ')
      val millis = words.getOrNull(1)?.toDoubleOrNull() ?: return emptyList()
      val delay = words.last().toDoubleOrNull() ?: return emptyList()
      val easing = Easing.of(words.drop(2).dropLast(1)) ?: return emptyList()
      val transition = Transition(millis, delay, easing, isDiscreteAllowed)
      return words.first().split(KEY_SEPARATOR).map { it to transition }
    }
  }
}
