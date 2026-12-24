package com.avi12.intellijsvelte.ui.style.motion.animation

import com.avi12.intellijsvelte.ui.style.motion.Members
import com.avi12.intellijsvelte.ui.style.motion.blend.Resting
import com.avi12.intellijsvelte.ui.style.motion.scroll.ScrollGeometry
import com.avi12.intellijsvelte.ui.style.motion.scroll.TimelineSource
import com.avi12.intellijsvelte.ui.style.motion.scroll.Timelines
import com.avi12.intellijsvelte.ui.style.motion.timing.Moment
import com.avi12.intellijsvelte.ui.style.motion.timing.Phase
import com.avi12.intellijsvelte.ui.style.motion.timing.PlayClock

/** What an animation shows at one moment: its keyframes, set out for the timeline as it is, and the place in them. */
private class Scene(
  val tracks: List<KeyframeTrack>,
  val moment: Moment
)

/** One animation of an element and its own time. */
internal data class AnimationRun(
  val animation: Animation,
  val clock: PlayClock,
  /** The triggers it waits for that are on, by name. */
  val openTriggers: Set<String> = emptySet()
) {
  private val timed by lazy { animation.keyframes.tracks() }
  private var placed: Pair<ScrollGeometry, List<KeyframeTrack>>? = null
  private var held: ScrollGeometry? = null

  /** How long nothing changes after [now], or null when no time will change it: it is over, held or driven by a scroller. */
  fun restAfter(now: Double): Double? {
    val isStill = clock.isPaused || animation.source != TimelineSource.Time
    if (isStill) {
      return null
    }
    val time = clock.at(now)
    return when (animation.timing.phaseAt(time, clock.isBackwards)) {
      Phase.BEFORE -> (animation.timing.delay - time).takeUnless { clock.isBackwards }
      Phase.ACTIVE -> 0.0
      Phase.AFTER -> (time - animation.timing.end).takeIf { clock.isBackwards }
    }
  }

  /** [style] with what the animation shows over it. */
  fun over(
    style: Members,
    now: Double,
    resting: Resting,
    timelines: Timelines
  ): Members {
    val scene = sceneAt(now, timelines) ?: return style
    val defaults = KeyframeDefaults(animation.easing, animation.composition, resting)
    return style.with(scene.tracks.associate { it.key to it.valueAt(scene.moment, style[it.key], defaults) })
  }

  private fun sceneAt(
    now: Double,
    timelines: Timelines
  ): Scene? {
    val isTimed = animation.source == TimelineSource.Time
    if (isTimed) {
      return animation.timing.momentAt(clock.at(now), clock.isBackwards)?.let { Scene(timed, it) }
    }
    val geometry = heldAt(timelines.geometryOf(animation.source)) ?: return null
    val (start, end) = geometry.endsOf(animation.range)
    val length = end - start
    val isEmpty = length <= 0
    val isPassed = geometry.offset >= end
    val share =
      when {
        !isEmpty -> (geometry.offset - start) / length
        isPassed -> 1.0
        else -> 0.0
      }
    return animation.timing.momentOver(share)?.let { Scene(tracksOn(geometry, start, length), it) }
  }

  // A pause keeps the place it finds the scroller at
  private fun heldAt(geometry: ScrollGeometry?): ScrollGeometry? {
    held = geometry.takeIf { animation.isPaused }?.let { held ?: it }
    return held ?: geometry
  }

  private fun tracksOn(
    geometry: ScrollGeometry,
    start: Double,
    length: Double
  ): List<KeyframeTrack> {
    placed?.takeIf { it.first == geometry.still }?.let { return it.second }
    val tracks =
      animation.keyframes.tracks { step ->
        val isOfPart = step.range != null
        if (isOfPart) {
          geometry.percentOf(step.range, step.offset, start, length)
        } else {
          step.offset
        }
      }
    placed = geometry.still to tracks
    return tracks
  }

  /** This once its triggers have turned as [timelines] says at [now]. */
  fun triggered(
    now: Double,
    timelines: Timelines
  ): AnimationRun =
    animation.triggers.fold(this) { run, use ->
      val isAlreadyOn = use.name in run.openTriggers
      val isOn = timelines.isTriggerOn(use.name, isAlreadyOn) ?: return@fold run
      val action =
        when {
          isOn && !isAlreadyOn -> use.onEnter
          isAlreadyOn && !isOn -> use.onLeave
          else -> return@fold run
        }
      val open = (run.openTriggers + use.name).takeIf { isOn } ?: (run.openTriggers - use.name)
      run.copy(clock = action.turn(run.clock, animation.timing, now), openTriggers = open)
    }
}
