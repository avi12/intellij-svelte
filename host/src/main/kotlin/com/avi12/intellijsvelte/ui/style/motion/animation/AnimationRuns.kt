package com.avi12.intellijsvelte.ui.style.motion.animation

import com.avi12.intellijsvelte.ui.style.motion.Members
import com.avi12.intellijsvelte.ui.style.motion.blend.Resting
import com.avi12.intellijsvelte.ui.style.motion.scroll.TimelineSource
import com.avi12.intellijsvelte.ui.style.motion.scroll.Timelines
import com.avi12.intellijsvelte.ui.style.motion.timing.PlayClock

/** The animations of one element: a new one starts, one that is still named goes on, and a later one is on top. */
internal class AnimationRuns {
  private var runs: List<AnimationRun> = emptyList()

  val isEmpty: Boolean
    get() = runs.isEmpty()

  /** Whether a scroller moves one of them, or starts it. */
  val isScrolled: Boolean
    get() = runs.any { it.animation.source != TimelineSource.Time || it.animation.triggers.isNotEmpty() }

  fun clear() {
    runs = emptyList()
  }

  /** Takes the animations of a new style over at [now]. */
  fun change(
    animations: List<Animation>,
    now: Double
  ) {
    val left = runs.toMutableList()
    // As on the web, one of several with the same name goes on as the last of them
    runs =
      animations
        .asReversed()
        .map { animation ->
          val going = left.findLast { it.animation.name == animation.name }
          left.remove(going)
          runOf(animation, going, now)
        }.asReversed()
  }

  private fun runOf(
    animation: Animation,
    going: AnimationRun?,
    now: Double
  ): AnimationRun {
    val rate = 0.0.takeIf { animation.isPaused } ?: 1.0
    val isNew = going == null || going.animation.triggers != animation.triggers
    if (isNew) {
      val clock = PlayClock.IDLE.takeIf { animation.triggers.isNotEmpty() } ?: PlayClock(now, rate = rate)
      return AnimationRun(animation, clock)
    }
    val isTurned = going.animation.isPaused != animation.isPaused && animation.triggers.isEmpty()
    val clock = going.clock.turned(now, rate).takeIf { isTurned } ?: going.clock
    return going.copy(animation = animation, clock = clock)
  }

  /** Starts every animation anew at [now], for an element that comes into view; one with a trigger waits for that. */
  fun restart(now: Double) {
    runs =
      runs.map { run ->
        run.copy(clock = run.clock.takeIf { it.isIdle } ?: run.clock.copy(since = now, local = 0.0))
      }
  }

  /** Turns the animations whose triggers turned by [now]. */
  fun trigger(
    now: Double,
    timelines: Timelines
  ) {
    runs = runs.map { it.triggered(now, timelines) }
  }

  /** [style] with every animation over it. */
  fun over(
    style: Members,
    now: Double,
    resting: Resting,
    timelines: Timelines
  ): Members = runs.fold(style) { shown, run -> run.over(shown, now, resting, timelines) }

  /** [style] once every animation that ends has: one that never does shows nothing. */
  fun ended(
    style: Members,
    resting: Resting
  ): Members =
    runs
      .filter {
        it.animation.timing.end
          .isFinite()
      }.fold(style) { shown, run ->
        run.copy(clock = PlayClock(0.0)).over(shown, run.animation.timing.end, resting, Timelines.None)
      }

  /** How long nothing changes after [now], or null when no time will change anything. */
  fun restAfter(now: Double): Double? = runs.mapNotNull { it.restAfter(now) }.minOrNull()
}
