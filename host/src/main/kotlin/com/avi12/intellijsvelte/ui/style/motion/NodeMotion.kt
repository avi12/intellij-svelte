package com.avi12.intellijsvelte.ui.style.motion

import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.motion.animation.Animation
import com.avi12.intellijsvelte.ui.style.motion.animation.AnimationRuns
import com.avi12.intellijsvelte.ui.style.motion.blend.Resting
import com.avi12.intellijsvelte.ui.style.motion.scroll.Timelines
import com.avi12.intellijsvelte.ui.style.motion.transition.StyleChange
import com.avi12.intellijsvelte.ui.style.motion.transition.TransitionRuns
import com.avi12.intellijsvelte.ui.style.motion.transition.Transitions

private const val NONE = "none"

/** What an element shows at one moment, and how long that stays as it is: null for good, zero for one frame. */
internal data class MotionFrame(
  val members: Members,
  val rest: Double?
)

/**
 * The style of one element in time: the one its stylesheets give it, the transitions that lead there and the
 * animations over it. It knows no component and no clock, so a test asks it about any moment.
 */
internal class NodeMotion {
  private val transitions = TransitionRuns()
  private val animations = AnimationRuns()
  private var target = Members()
  private var isUnstyled = true

  /** Whether a scroller moves the element, or starts what does. */
  val isScrolled: Boolean
    get() = animations.isScrolled

  /** Whether [next] asks for motion, now or once it changes. */
  fun isMoving(next: Members): Boolean = next.isAskingForMotion || !transitions.isEmpty || !animations.isEmpty

  private val Members.isAskingForMotion: Boolean
    get() = StyleKey.TRANSITIONS in keys || StyleKey.KEYFRAMES in keys

  /** Takes [next] over at once: nothing of it has been on screen, so nothing leads there. */
  fun settle(next: Members) {
    isUnstyled = false
    target = next
    transitions.clear()
    animations.clear()
  }

  /**
   * Takes [next] over at [now], and starts what leads there. What is not [isSeen] has no way behind it, but for the
   * one its `@starting-style` begins.
   */
  fun change(
    next: Members,
    now: Double,
    resting: Resting,
    isSeen: Boolean = true
  ) {
    val before = beforeStyle(next, isSeen)
    val change =
      StyleChange(
        before = before,
        after = next,
        transitions = Transitions.parse(JsonObject(next.toMap())),
        oklabKeys = (before.oklabKeys + next.oklabKeys).toSet(),
        resting = resting
      )
    transitions.change(change, now)
    val isGone = next.isHidden && !transitions.isMoving(StyleKey.DISPLAY)
    if (isGone) {
      transitions.clear()
    }
    // An element that is not displayed runs no animation, and starts them anew once it is
    animations.change(
      if (next.isHidden) {
        emptyList()
      } else {
        Animation.listOf(next)
      },
      now
    )
    target = next
    isUnstyled = false
  }

  // `@starting-style` is where an element comes from the first time it shows, and each time `display: none` ends
  private fun beforeStyle(
    next: Members,
    isSeen: Boolean
  ): Members {
    val isAppearing = isUnstyled || (target.isHidden && !next.isHidden)
    val start = (next[StyleKey.STARTING_STYLE] as? JsonObject).takeIf { isAppearing }
    val isComingFromNowhere = isAppearing || !isSeen
    return when {
      start != null -> Members.of(start)
      isComingFromNowhere -> next
      else -> target
    }
  }

  /** Starts over at [now], for an element that comes on screen with a style it has not shown. */
  fun restart(now: Double) {
    transitions.restart(now)
    animations.restart(now)
  }

  fun frameAt(
    now: Double,
    resting: Resting,
    timelines: Timelines = Timelines.None
  ): MotionFrame {
    animations.trigger(now, timelines)
    val shown = animations.over(target.with(transitions.sample(now)), now, resting, timelines)
    return MotionFrame(shown, listOfNotNull(transitions.restAfter(now), animations.restAfter(now)).minOrNull())
  }

  /** What is left when every motion is over, for a user who asks for none. */
  fun end(resting: Resting): Members = animations.over(target, Double.MAX_VALUE, resting, Timelines.None)
}

internal val Members.isHidden: Boolean
  get() = this[StyleKey.DISPLAY].stringOrNull() == NONE

private val Members.oklabKeys: List<String>
  get() = this[StyleKey.OKLAB_COLORS].stringsOrEmpty()
