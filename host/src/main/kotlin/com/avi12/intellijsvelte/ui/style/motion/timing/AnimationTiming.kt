package com.avi12.intellijsvelte.ui.style.motion.timing

import kotlin.math.floor

/** `animation-direction`: which way each run goes through the keyframes. */
internal enum class PlayDirection(
  val wireName: String
) {
  NORMAL("normal"),
  REVERSE("reverse"),
  ALTERNATE("alternate"),
  ALTERNATE_REVERSE("alternate-reverse"),
}

/** `animation-fill-mode`: whether the first and the last keyframe hold outside the run. */
internal enum class FillMode(
  val wireName: String
) {
  NONE("none"),
  FORWARDS("forwards"),
  BACKWARDS("backwards"),
  BOTH("both"),
  ;

  val shouldHoldStart: Boolean
    get() = this == BACKWARDS || this == BOTH

  val shouldHoldEnd: Boolean
    get() = this == FORWARDS || this == BOTH
}

/** Where an animation's time is: in its delay, in its runs or after them. */
internal enum class Phase { BEFORE, ACTIVE, AFTER }

/** How far through its keyframes an animation is (0 to 1), and whether that is where it waits to start. */
internal data class Moment(
  val share: Double,
  val isBefore: Boolean = false
)

/** The time of a CSS animation. A null duration is `auto`: no time at all, or the whole of a scroll timeline. */
internal data class AnimationTiming(
  val duration: Double? = null,
  val delay: Double = 0.0,
  val iterations: Double = 1.0,
  val direction: PlayDirection = PlayDirection.NORMAL,
  val fill: FillMode = FillMode.NONE
) {
  private val run: Double
    get() = duration ?: 0.0

  /** When the last run ends. */
  val end: Double
    get() = delay + (0.0.takeIf { run == 0.0 || iterations == 0.0 } ?: (run * iterations))

  /** This timing spread over a timeline of [length]: times keep their proportions, and `auto` fills it. */
  fun over(length: Double): AnimationTiming {
    val runs = iterations.takeIf(Double::isFinite) ?: 1.0
    val whole = delay + run * runs
    val isAuto = run == 0.0 || whole <= 0
    if (isAuto) {
      return copy(duration = length / runs.coerceAtLeast(Double.MIN_VALUE), delay = 0.0, iterations = runs)
    }
    return copy(duration = run / whole * length, delay = delay / whole * length, iterations = runs)
  }

  /** The phase at [time], counted from the start of the delay. An animation played backwards is before at its start. */
  fun phaseAt(
    time: Double,
    isBackwards: Boolean = false
  ): Phase {
    val isBefore = time < delay || (isBackwards && time == delay)
    val isAfter = time > end || (!isBackwards && time == end)
    return when {
      isBefore -> Phase.BEFORE
      isAfter -> Phase.AFTER
      else -> Phase.ACTIVE
    }
  }

  /** Where in the keyframes a scroll timeline is once it has gone [share] of the way, its very end included. */
  fun momentOver(share: Double): Moment? {
    val spread = over(1.0)
    val isAtEnd = share == spread.end
    return Moment(spread.finalShare()).takeIf { isAtEnd } ?: spread.momentAt(share)
  }

  /** Where in the keyframes [time] is, or null when the animation shows nothing then. */
  fun momentAt(
    time: Double,
    isBackwards: Boolean = false
  ): Moment? =
    when (phaseAt(time, isBackwards)) {
      Phase.BEFORE -> {
        Moment(shareOf(0, 0.0), isBefore = true).takeIf { fill.shouldHoldStart }
      }

      Phase.ACTIVE -> {
        val position = (time - delay) / run
        val whole = floor(position)
        val isAtEnd = time == end
        Moment(finalShare().takeIf { isAtEnd } ?: shareOf(whole.toLong(), position - whole))
      }

      Phase.AFTER -> {
        Moment(finalShare()).takeIf { fill.shouldHoldEnd }
      }
    }

  // The run that ends the animation: the last whole one, or the part of the next one that is left
  private fun finalShare(): Double {
    if (!iterations.isFinite()) {
      return shareOf(0, 1.0)
    }
    val whole = floor(iterations)
    val rest = iterations - whole
    val isWhole = rest == 0.0 && whole > 0
    return if (isWhole) {
      shareOf(whole.toLong() - 1, 1.0)
    } else {
      shareOf(whole.toLong(), rest)
    }
  }

  // How far through the keyframes the [share] of run number [index] is, the direction applied
  private fun shareOf(
    index: Long,
    share: Double
  ): Double {
    val isOdd = index % 2 == 1L
    val isReversed =
      when (direction) {
        PlayDirection.NORMAL -> false
        PlayDirection.REVERSE -> true
        PlayDirection.ALTERNATE -> isOdd
        PlayDirection.ALTERNATE_REVERSE -> !isOdd
      }
    return (1 - share).takeIf { isReversed } ?: share
  }
}

/** The time of one animation: since when it plays, how fast, and where it was then. A rate of zero is a pause. */
internal data class PlayClock(
  val since: Double,
  val local: Double = 0.0,
  val rate: Double = 1.0
) {
  val isPaused: Boolean
    get() = rate == 0.0

  val isBackwards: Boolean
    get() = rate < 0

  /** Whether it waits for a trigger, before its start. */
  val isIdle: Boolean
    get() = local == Double.NEGATIVE_INFINITY

  fun at(now: Double): Double =
    if (isPaused) {
      local
    } else {
      local + (now - since) * rate
    }

  /** The same moment, going on at [rate] from [now]. */
  fun turned(
    now: Double,
    rate: Double
  ): PlayClock = PlayClock(now, at(now), rate)

  companion object {
    /** The time of an animation that has not been started. */
    val IDLE = PlayClock(since = 0.0, local = Double.NEGATIVE_INFINITY, rate = 0.0)
  }
}
