package com.avi12.intellijsvelte.ui.style.motion.scroll

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.length.Length

private const val NONE = "none"

/** The way a scroller goes: text runs across and blocks go down in an IDE, so `block` is `y` and `inline` is `x`. */
internal enum class ScrollAxis(
  val wireName: String,
  val isVertical: Boolean
) {
  BLOCK("block", isVertical = true),
  INLINE("inline", isVertical = false),
  X("x", isVertical = false),
  Y("y", isVertical = true);

  companion object {
    fun of(name: String?): ScrollAxis = entries.firstOrNull { it.wireName == name } ?: BLOCK
  }
}

/** Which scroller `scroll()` reads. */
internal enum class ScrollerChoice(
  val wireName: String
) {
  NEAREST("nearest"),
  ROOT("root"),
  SELF("self")
}

/** `view-timeline-inset`: how much shorter the visible part counts at its two ends; null is `auto`, which is nothing. */
internal data class ViewInset(
  val start: Length? = null,
  val end: Length? = null
) {
  companion object {
    fun of(json: JsonValue): ViewInset = ViewInset(Length.of(json.member("start")), Length.of(json.member("end")))
  }
}

/** What drives an animation: time, or how far something is scrolled. */
internal sealed interface TimelineSource {
  /** `auto`: the time since the animation started. */
  data object Time : TimelineSource

  /** `none`: nothing, so the animation shows nothing. */
  data object Nothing : TimelineSource

  data class Scroll(
    val scroller: ScrollerChoice,
    val axis: ScrollAxis
  ) : TimelineSource

  data class View(
    val axis: ScrollAxis,
    val inset: ViewInset
  ) : TimelineSource

  /** A timeline that this element, or one above it, gives a name. */
  data class Named(
    val name: String
  ) : TimelineSource

  companion object {
    fun of(json: JsonValue): TimelineSource {
      val axis = ScrollAxis.of(json.member("axis").stringOrNull())
      return when (json.member("kind").stringOrNull() ?: json.stringOrNull()) {
        "scroll" -> {
          val scroller = json.member("scroller").stringOrNull()
          Scroll(ScrollerChoice.entries.firstOrNull { it.wireName == scroller } ?: ScrollerChoice.NEAREST, axis)
        }

        "view" -> {
          View(axis, ViewInset.of(json.member("inset")))
        }

        "named" -> {
          Named(json.member("name").stringOrNull().orEmpty())
        }

        NONE -> {
          Nothing
        }

        else -> {
          Time
        }
      }
    }
  }
}
