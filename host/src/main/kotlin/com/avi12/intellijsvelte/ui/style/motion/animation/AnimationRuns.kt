package com.avi12.intellijsvelte.ui.style.motion.animation

import com.avi12.intellijsvelte.ui.style.motion.Members
import com.avi12.intellijsvelte.ui.style.motion.blend.Resting
import com.avi12.intellijsvelte.ui.style.motion.timing.Moment
import com.avi12.intellijsvelte.ui.style.motion.timing.Phase
import com.avi12.intellijsvelte.ui.style.motion.timing.PlayClock

/** One animation and its own time. */
internal data class AnimationRun(
  val animation: Animation,
  val clock: PlayClock,
) {
  private val tracks by lazy { animation.keyframes.tracks() }

  fun momentAt(now: Double): Moment? = animation.timing.momentAt(clock.at(now), clock.isBackwards)

  /** How long nothing changes after [now], or null when nothing ever will. */
  fun restAfter(now: Double): Double? {
    if (clock.isPaused) {
      return null
    }
    val time = clock.at(now)
    return when (animation.timing.phaseAt(time, clock.isBackwards)) {
      Phase.BEFORE -> (animation.timing.delay - time).takeUnless { clock.isBackwards }
      Phase.ACTIVE -> 0.0
      Phase.AFTER -> (time - animation.timing.end).takeIf { clock.isBackwards }
    }
  }

  /** [style] with what the animation shows at [moment] over it. */
  fun over(
    style: Members,
    moment: Moment,
    resting: Resting,
  ): Members {
    val defaults = KeyframeDefaults(animation.easing, animation.composition, resting)
    return style.with(tracks.associate { track -> track.key to track.valueAt(moment, style[track.key], defaults) })
  }
}

/** The animations of one element: a new one starts, one that is still named goes on, and a later one is on top. */
internal class AnimationRuns {
  private var runs: List<AnimationRun> = emptyList()

  val isEmpty: Boolean
    get() = runs.isEmpty()

  fun clear() {
    runs = emptyList()
  }

  /** Takes the animations of a new style over at [now]. */
  fun change(
    animations: List<Animation>,
    now: Double,
  ) {
    val left = runs.toMutableList()
    // As on the web, one of several with the same name goes on as the last of them
    runs =
      animations
        .asReversed()
        .map { animation ->
          val going = left.findLast { it.animation.name == animation.name }
          left.remove(going)
          AnimationRun(animation, clockOf(animation, going, now))
        }.asReversed()
  }

  private fun clockOf(
    animation: Animation,
    going: AnimationRun?,
    now: Double,
  ): PlayClock {
    val rate = 0.0.takeIf { animation.isPaused } ?: 1.0
    val isNew = going == null
    if (isNew) {
      return PlayClock(now, rate = rate)
    }
    val isTurned = going.animation.isPaused != animation.isPaused
    return if (isTurned) {
      going.clock.turned(now, rate)
    } else {
      going.clock
    }
  }

  /** Starts every animation anew at [now], for an element that comes into view. */
  fun restart(now: Double) {
    runs = runs.map { it.copy(clock = it.clock.copy(since = now, local = 0.0)) }
  }

  /** [style] with every animation over it. */
  fun over(
    style: Members,
    now: Double,
    resting: Resting,
  ): Members =
    runs.fold(style) { shown, run ->
      val moment = run.momentAt(now)
      val isShowingNothing = moment == null
      if (isShowingNothing) {
        shown
      } else {
        run.over(shown, moment, resting)
      }
    }

  /** How long nothing changes after [now], or null when nothing ever will. */
  fun restAfter(now: Double): Double? = runs.mapNotNull { it.restAfter(now) }.minOrNull()
}
