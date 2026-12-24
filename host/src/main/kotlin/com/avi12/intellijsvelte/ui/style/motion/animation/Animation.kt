package com.avi12.intellijsvelte.ui.style.motion.animation

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.motion.Members
import com.avi12.intellijsvelte.ui.style.motion.blend.Composition
import com.avi12.intellijsvelte.ui.style.motion.scroll.RangePlace
import com.avi12.intellijsvelte.ui.style.motion.scroll.ScrollRange
import com.avi12.intellijsvelte.ui.style.motion.scroll.TimelineSource
import com.avi12.intellijsvelte.ui.style.motion.scroll.TriggerUse
import com.avi12.intellijsvelte.ui.style.motion.timing.AnimationTiming
import com.avi12.intellijsvelte.ui.style.motion.timing.Easing
import com.avi12.intellijsvelte.ui.style.motion.timing.FillMode
import com.avi12.intellijsvelte.ui.style.motion.timing.PlayDirection

private const val INFINITE = "infinite"
private const val PAUSED = "paused"

/** One CSS animation of an element: the steps of its rule and how the host runs through them. */
internal data class Animation(
  /** The name of its `@keyframes`, by which one that goes on is told from one that starts. */
  val name: String,
  val timing: AnimationTiming,
  val easing: Easing,
  val composition: Composition,
  val isPaused: Boolean,
  val keyframes: Keyframes,
  val source: TimelineSource = TimelineSource.Time,
  /** The part of a scroll timeline it runs over. */
  val range: ScrollRange = ScrollRange(),
  /** What it waits for, empty when it starts by itself. */
  val triggers: List<TriggerUse> = emptyList()
) {
  companion object {
    /**
     * Reads the `animation*` keys, each a value or a list with one for every animation, beside the `keyframes` the
     * cascade resolved. One that has none, or an easing this host does not know, is left out.
     */
    fun listOf(style: Members): List<Animation> {
      val count = Columns.countOf(style, StyleKey.KEYFRAMES)
      return List(count) { Columns(style, it) }.mapNotNull(::read)
    }

    private fun read(columns: Columns): Animation? {
      val keyframes = Keyframes.of(columns[StyleKey.KEYFRAMES]) ?: return null
      val words = columns.easing().stringsOrEmpty()
      return Animation(
        name = columns.text(StyleKey.ANIMATION_NAMES).orEmpty(),
        timing = timingOf(columns),
        easing =
          if (words.isEmpty()) {
            Easing.EASE
          } else {
            Easing.of(words) ?: return null
          },
        composition = Composition.of(columns.text(StyleKey.ANIMATION_COMPOSITION)) ?: Composition.REPLACE,
        isPaused = columns.text(StyleKey.ANIMATION_PLAY_STATE) == PAUSED,
        keyframes = keyframes,
        source = TimelineSource.of(columns[StyleKey.ANIMATION_TIMELINE]),
        range =
          ScrollRange(
            RangePlace.of(columns[StyleKey.ANIMATION_RANGE_START]),
            RangePlace.of(columns[StyleKey.ANIMATION_RANGE_END])
          ),
        triggers = TriggerUse.listOf(columns[StyleKey.ANIMATION_TRIGGER])
      )
    }

    private fun timingOf(columns: Columns): AnimationTiming {
      val count = columns.text(StyleKey.ANIMATION_ITERATIONS)
      val direction = columns.text(StyleKey.ANIMATION_DIRECTION)
      val fill = columns.text(StyleKey.ANIMATION_FILL)
      return AnimationTiming(
        duration = columns[StyleKey.ANIMATION_DURATION].doubleOrNull(),
        delay = columns[StyleKey.ANIMATION_DELAY].doubleOrNull() ?: 0.0,
        iterations = Double.POSITIVE_INFINITY.takeIf { count == INFINITE } ?: count?.toDoubleOrNull() ?: 1.0,
        direction = PlayDirection.entries.firstOrNull { it.wireName == direction } ?: PlayDirection.NORMAL,
        fill = FillMode.entries.firstOrNull { it.wireName == fill } ?: FillMode.NONE
      )
    }
  }
}

/** One animation's share of the lists of a style; a list that is shorter repeats. */
internal class Columns(
  private val style: Members,
  private val index: Int
) {
  operator fun get(key: String): JsonValue {
    val value = style[key]
    val items = (value as? JsonArray)?.items ?: return value
    return if (items.isEmpty()) {
      JsonNull
    } else {
      items[index % items.size]
    }
  }

  fun text(key: String): String? = this[key].stringOrNull()

  // An easing is a list of words itself
  fun easing(): JsonValue {
    val value = style[StyleKey.ANIMATION_EASING]
    val isAlone = (value as? JsonArray)?.items?.firstOrNull() is JsonString
    return if (isAlone) {
      value
    } else {
      this[StyleKey.ANIMATION_EASING]
    }
  }

  companion object {
    /** How many items the list of [key] has: none when the style does not say it. */
    fun countOf(
      style: Members,
      key: String
    ): Int {
      val value = style[key]
      return (value as? JsonArray)?.items?.size ?: 1.takeIf { value != JsonNull } ?: 0
    }
  }
}
