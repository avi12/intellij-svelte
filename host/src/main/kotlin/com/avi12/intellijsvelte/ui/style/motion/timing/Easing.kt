package com.avi12.intellijsvelte.ui.style.motion.timing

import kotlin.math.floor

private const val SEARCH_STEPS = 30
private const val INNER_POINT_WEIGHT = 3
private const val COORDINATES = 2
private const val POINTS = 2
private const val STEPS = "steps"
private const val LINEAR = "linear"

/** A CSS easing function: how far along a change is, once a share of its time has passed. */
internal sealed interface Easing {
  /**
   * The progress at [time], which is 0 to 1. [isBefore] says that the time has not come yet, when a step that would
   * be at that very moment has not been taken.
   */
  fun progress(
    time: Double,
    isBefore: Boolean = false,
  ): Double

  companion object {
    /** `ease`, what a change follows when nothing says otherwise. */
    val EASE: Easing = CubicBezier(0.25, 0.1, 0.25, 1.0)

    /**
     * Reads the words the style engine writes: `x1 y1 x2 y2`, `steps <count> <jump>`, or `linear` and its points; null
     * for any others, which an engine newer than this host may write.
     */
    fun of(words: List<String>): Easing? =
      when (words.firstOrNull()) {
        STEPS -> Steps.of(words.drop(1))
        LINEAR -> Polyline.of(words.drop(1))
        else -> CubicBezier.of(words)
      }
  }
}

/** `cubic-bezier()`: its curve gives time and progress for a parameter. */
internal data class CubicBezier(
  private val x1: Double,
  private val y1: Double,
  private val x2: Double,
  private val y2: Double,
) : Easing {
  override fun progress(
    time: Double,
    isBefore: Boolean,
  ): Double {
    val isInside = time > 0 && time < 1
    if (!isInside) {
      return time.coerceIn(0.0, 1.0)
    }
    val isStraight = x1 == y1 && x2 == y2
    if (isStraight) {
      return time
    }
    // So the parameter of this time is searched for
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
    return bezier((low + high) / 2, y1, y2)
  }

  private fun bezier(
    at: Double,
    first: Double,
    second: Double,
  ): Double {
    val rest = 1 - at
    return INNER_POINT_WEIGHT * rest * at * (rest * first + at * second) + at * at * at
  }

  companion object {
    fun of(words: List<String>): CubicBezier? {
      val numbers = words.map { it.toDoubleOrNull() ?: return null }
      val points = numbers.chunked(COORDINATES).takeIf { numbers.size == COORDINATES * POINTS } ?: return null
      val (first, second) = points
      return CubicBezier(first.first(), first.last(), second.first(), second.last())
    }
  }
}

/** Where the steps of `steps()` are taken. */
internal enum class Jump(
  val wireName: String,
  val hasStart: Boolean,
  val hasEnd: Boolean,
) {
  START("jump-start", hasStart = true, hasEnd = false),
  END("jump-end", hasStart = false, hasEnd = true),
  NONE("jump-none", hasStart = false, hasEnd = false),
  BOTH("jump-both", hasStart = true, hasEnd = true),
}

/** `steps()`. */
internal data class Steps(
  private val count: Int,
  private val jump: Jump,
) : Easing {
  override fun progress(
    time: Double,
    isBefore: Boolean,
  ): Double {
    val passed = floor(time * count)
    val isAtStep = time * count == passed
    val taken = passed - 1.0.takeIf { isBefore && isAtStep }.orZero() + 1.0.takeIf { jump.hasStart }.orZero()
    // `jump-none` holds both ends, so it has one step less, and `jump-both` neither, so one more
    val levels = count - 1 + listOf(jump.hasStart, jump.hasEnd).count { it }
    return taken.coerceIn(0.0, levels.toDouble()) / levels
  }

  private fun Double?.orZero() = this ?: 0.0

  companion object {
    fun of(words: List<String>): Steps? {
      val count = words.firstOrNull()?.toIntOrNull()?.takeIf { it > 0 } ?: return null
      val jump = Jump.entries.firstOrNull { it.wireName == words.getOrNull(1) } ?: return null
      return Steps(count, jump).takeUnless { jump == Jump.NONE && count == 1 }
    }
  }
}

/** `linear()`: straight lines between points, the times of which never go back. */
internal data class Polyline(
  private val points: List<Pair<Double, Double>>,
) : Easing {
  override fun progress(
    time: Double,
    isBefore: Boolean,
  ): Double {
    val last = points.last()
    val isAlone = points.size == 1
    if (isAlone) {
      return last.second
    }
    // Beyond the ends, the first and the last line go on
    val next = points.indexOfFirst { it.first > time }.takeIf { it >= 0 } ?: points.lastIndex
    val end = next.coerceAtLeast(1)
    val (startTime, start) = points[end - 1]
    val (endTime, target) = points[end]
    val isSudden = endTime == startTime
    if (isSudden) {
      return target
    }
    return start + (target - start) * (time - startTime) / (endTime - startTime)
  }

  companion object {
    fun of(words: List<String>): Polyline? {
      val points =
        words.map { word ->
          val (time, progress) = word.split(':').map { it.toDoubleOrNull() }.takeIf { it.size == 2 } ?: return null
          (time ?: return null) to (progress ?: return null)
        }
      return Polyline(points).takeIf { points.isNotEmpty() }
    }
  }
}
