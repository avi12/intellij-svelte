package com.avi12.intellijsvelte.ui.style.motion.scroll

import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.ui.style.motion.timing.AnimationTiming
import com.avi12.intellijsvelte.ui.style.motion.timing.PlayClock

private const val BACKWARDS = -1.0

/** What a turn of a trigger does to an animation. */
internal enum class TriggerAction(
  val wireName: String
) {
  NONE("none"),
  PLAY("play"),
  PLAY_ONCE("play-once"),
  PLAY_FORWARDS("play-forwards"),
  PLAY_BACKWARDS("play-backwards"),
  PAUSE("pause"),
  RESET("reset"),
  REPLAY("replay");

  /** The time of an animation after this, at [now]; [timing] says when the animation is over. */
  fun turn(
    clock: PlayClock,
    timing: AnimationTiming,
    now: Double
  ): PlayClock {
    val local = clock.at(now).coerceIn(0.0, timing.end)
    val isOver = !clock.isIdle && clock.at(now) >= timing.end
    val fromStart = PlayClock(now)
    return when (this) {
      NONE -> clock
      PLAY -> fromStart.takeIf { isOver } ?: PlayClock(now, local)
      PLAY_ONCE -> clock.takeIf { isOver } ?: PlayClock(now, local)
      PLAY_FORWARDS -> PlayClock(now, local)
      PLAY_BACKWARDS -> clock.takeIf { it.isIdle } ?: PlayClock(now, local, BACKWARDS)
      PAUSE -> clock.takeIf { it.isIdle } ?: PlayClock(now, local, 0.0)
      RESET -> PlayClock.IDLE
      REPLAY -> fromStart
    }
  }

  companion object {
    fun of(name: String?): TriggerAction = entries.firstOrNull { it.wireName == name } ?: NONE
  }
}

/** `animation-trigger`: a trigger an animation waits for, and what it does as it turns on and off. */
internal data class TriggerUse(
  val name: String,
  val onEnter: TriggerAction,
  val onLeave: TriggerAction
) {
  companion object {
    fun listOf(json: JsonValue): List<TriggerUse> =
      json.member("triggers").itemsOrEmpty().mapNotNull { use ->
        val actions = use.member("actions").stringsOrEmpty().map(TriggerAction::of)
        val name = use.member("name").stringOrNull() ?: return@mapNotNull null
        TriggerUse(name, actions.firstOrNull() ?: TriggerAction.NONE, actions.getOrNull(1) ?: TriggerAction.NONE)
      }
  }
}

/** One `timeline-trigger`: it turns on in one range of its timeline, and off once it is out of another. */
internal data class TimelineTrigger(
  val source: TimelineSource,
  val activation: ScrollRange,
  val active: ScrollRange
) {
  /** Whether the trigger is on at [geometry], [isOn] being whether it was. */
  fun isOnAt(
    geometry: ScrollGeometry,
    isOn: Boolean
  ): Boolean {
    val (start, end) = geometry.endsOf(active.takeIf { isOn } ?: activation)
    return geometry.offset in start..end
  }

  companion object {
    private val auto = JsonString("auto")

    /** The range that keeps a trigger on, an `auto` end being the one that turns it on. */
    fun activeRange(
      start: JsonValue,
      end: JsonValue,
      activation: ScrollRange
    ) = ScrollRange(
      start = activation.start.takeIf { start == auto } ?: RangePlace.of(start),
      end = activation.end.takeIf { end == auto } ?: RangePlace.of(end)
    )
  }
}
