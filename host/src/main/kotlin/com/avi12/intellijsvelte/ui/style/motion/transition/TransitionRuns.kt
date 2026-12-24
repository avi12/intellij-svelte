package com.avi12.intellijsvelte.ui.style.motion.transition

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.motion.Members
import com.avi12.intellijsvelte.ui.style.motion.blend.Movement
import com.avi12.intellijsvelte.ui.style.motion.blend.PathPoint
import com.avi12.intellijsvelte.ui.style.motion.blend.Resting
import com.avi12.intellijsvelte.ui.style.motion.blend.Route
import kotlin.math.abs

/** One style key on its way: since when, and what a change back would undo. */
private data class TransitionRun(
  val route: Route,
  val transition: Transition,
  val started: Double,
  /** Where this run would be going back to, and how much of its time a run that goes back takes. */
  val reversingFrom: JsonValue,
  val shortening: Double = 1.0
) {
  fun shareAt(now: Double): Double = transition.progressAt(now - started)

  fun valueAt(now: Double): JsonValue = route.value(shareAt(now))

  fun isDoneAt(now: Double): Boolean = transition.isDoneAt(now - started)
}

/** A style before a change and after it, and what moves it. */
internal class StyleChange(
  val before: Members,
  val after: Members,
  val transitions: Transitions,
  val oklabKeys: Set<String>,
  val resting: Resting
) {
  /** What a key goes through on its way, when that is no straight line. */
  fun pathOf(key: String): List<PathPoint> = Route.pathOf(key, after[StyleKey.TRANSITION_PATHS])
}

/**
 * The transitions of one element under way, as CSS Transitions runs them: a change of a style key starts one, another
 * change turns it from where it is, and one back takes only the time it had been under way.
 */
internal class TransitionRuns {
  private var runs: Map<String, TransitionRun> = emptyMap()

  val isEmpty: Boolean
    get() = runs.isEmpty()

  fun isMoving(key: String): Boolean = key in runs

  fun clear() {
    runs = emptyMap()
  }

  /** Starts every one of them anew at [now]. */
  fun restart(now: Double) {
    runs = runs.mapValues { it.value.copy(started = now) }
  }

  /** Takes a new style over at [now]. */
  fun change(
    change: StyleChange,
    now: Double
  ) {
    val keys = (change.before.keys + change.after.keys + runs.keys).filterNot(Members.Companion::isOfMotion)
    runs =
      keys
        .mapNotNull { key -> next(key, change, now)?.let { key to it } }
        .toMap()
  }

  private fun next(
    key: String,
    change: StyleChange,
    now: Double
  ): TransitionRun? {
    val transition = change.transitions.of(key) ?: return null
    val target = change.after[key]
    val running = runs[key]?.takeUnless { it.isDoneAt(now) }
    val isGoingOn = running != null && running.route.movement.to == target
    if (isGoingOn) {
      return running
    }
    val current = running?.valueAt(now) ?: change.before[key]
    val isThere = current == target
    if (isThere) {
      return null
    }
    val movement = Movement(key, current, target, key in change.oklabKeys, change.resting)
    // What is turned on its way comes from somewhere the style engine knows nothing of
    val path = change.pathOf(key).takeIf { running == null }
    val route = Route(movement, path.orEmpty())
    val isBack = running != null && running.reversingFrom == target
    val run =
      if (isBack) {
        reversed(running, route, transition, now)
      } else {
        TransitionRun(route, transition, now, reversingFrom = current)
      }
    val canMove = run.transition.whole > 0 && (route.isSmooth || transition.isDiscreteAllowed)
    return run.takeIf { canMove }
  }

  private fun reversed(
    running: TransitionRun,
    route: Route,
    transition: Transition,
    now: Double
  ): TransitionRun {
    val passed = abs(running.shareAt(now) * running.shortening + (1 - running.shortening)).coerceIn(0.0, 1.0)
    val delay = transition.delayMillis
    val isStartedAhead = delay < 0
    val shortened =
      transition.copy(
        millis = transition.millis * passed,
        delayMillis = (delay * passed).takeIf { isStartedAhead } ?: delay
      )
    return TransitionRun(route, shortened, now, reversingFrom = running.route.movement.to, shortening = passed)
  }

  /** What the keys under way show at [now], over what the style says. */
  fun sample(now: Double): Map<String, JsonValue> {
    runs = runs.filterValues { !it.isDoneAt(now) }
    return runs.mapValues { it.value.valueAt(now) }
  }

  /** How long nothing changes after [now], or null when nothing is under way. */
  fun restAfter(now: Double): Double? =
    runs.values.minOfOrNull { (it.started + it.transition.delayMillis - now).coerceAtLeast(0.0) }
}
