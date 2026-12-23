package com.avi12.intellijsvelte.ui.style

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.ui.style.length.Length
import kotlin.math.roundToInt

/** `scrollbar-gutter`: where the room for a scroll bar stays free while nothing scrolls. */
internal enum class Gutter(
  override val wireName: String
) : WireWord {
  STABLE("stable"),
  BOTH_EDGES("stable both-edges")
}

/** `overflow-anchor`: whether what the user looks at stays in place; null when no stylesheet says. */
internal enum class Anchoring(
  override val wireName: String
) : WireWord {
  AUTO("auto"),
  NONE("none")
}

/** Where on an axis an element comes to rest: at the start, the middle or the end of the scroll pane. */
internal enum class SnapEdge(
  override val wireName: String
) : WireWord {
  START("start"),
  CENTER("center"),
  END("end")
}

/** The ways a finger may scroll from an element. */
internal enum class TouchWay(
  override val wireName: String
) : WireWord {
  LEFT("left"),
  RIGHT("right"),
  UP("up"),
  DOWN("down")
}

/** `scroll-snap-type`: the axes that snap, and whether they always do or only when an element is near. */
internal data class SnapType(
  val isAcross: Boolean,
  val isDown: Boolean,
  val isMandatory: Boolean
) {
  companion object {
    fun of(words: List<String>): SnapType? {
      val axis = words.firstOrNull() ?: return null
      return SnapType(
        isAcross = axis == "x" || axis == "both",
        isDown = axis == "y" || axis == "both",
        isMandatory = words.getOrNull(1) == "mandatory"
      )
    }
  }
}

/** The room at each edge of a scroll pane, null for none; a share is one of the pane. */
internal data class ScrollPadding(
  val top: Length? = null,
  val right: Length? = null,
  val bottom: Length? = null,
  val left: Length? = null
)

/** What the stylesheets say of scrolling: of a scroll pane itself, and of an element in one. */
internal data class ScrollStyle(
  val isSmooth: Boolean = false,
  val isFreeAxis: Boolean = false,
  val isContainedAcross: Boolean = false,
  val isContainedDown: Boolean = false,
  val padding: ScrollPadding = ScrollPadding(),
  val snapType: SnapType? = null,
  val gutter: Gutter? = null,
  val anchoring: Anchoring? = null,
  /** The room kept around the element when it is scrolled to. */
  val margin: Edges = Edges(),
  val snapDown: SnapEdge? = null,
  val snapAcross: SnapEdge? = null,
  val isStopping: Boolean = false,
  val isInitialTarget: Boolean = false,
  /** Null allows every way. */
  val touch: Set<TouchWay>? = null
) {
  companion object {
    fun parse(json: JsonValue): ScrollStyle {
      fun text(key: String) = json.member(key).stringOrNull()

      fun pixels(key: String) = json.member(key).doubleOrNull()?.roundToInt() ?: 0
      val snaps = json.member(StyleKey.SCROLL_SNAP_ALIGN).stringsOrEmpty()
      val touch = json.member(StyleKey.TOUCH_ACTION).takeIf { it != JsonNull }
      return ScrollStyle(
        isSmooth = text(StyleKey.SCROLL_BEHAVIOR) == "smooth",
        isFreeAxis = text(StyleKey.SCROLL_AXIS_LOCK) == "none",
        isContainedAcross = text(StyleKey.OVERSCROLL_X) in CONTAINED,
        isContainedDown = text(StyleKey.OVERSCROLL_Y) in CONTAINED,
        padding =
          ScrollPadding(
            Length.of(json.member(StyleKey.SCROLL_PADDING_TOP)),
            Length.of(json.member(StyleKey.SCROLL_PADDING_RIGHT)),
            Length.of(json.member(StyleKey.SCROLL_PADDING_BOTTOM)),
            Length.of(json.member(StyleKey.SCROLL_PADDING_LEFT))
          ),
        snapType = SnapType.of(json.member(StyleKey.SCROLL_SNAP_TYPE).stringsOrEmpty()),
        gutter = json.word<Gutter>(StyleKey.SCROLLBAR_GUTTER),
        anchoring = json.word<Anchoring>(StyleKey.OVERFLOW_ANCHOR),
        margin =
          Edges(
            pixels(StyleKey.SCROLL_MARGIN_TOP),
            pixels(StyleKey.SCROLL_MARGIN_RIGHT),
            pixels(StyleKey.SCROLL_MARGIN_BOTTOM),
            pixels(StyleKey.SCROLL_MARGIN_LEFT)
          ),
        snapDown = wordOf<SnapEdge>(snaps.firstOrNull()),
        snapAcross = wordOf<SnapEdge>(snaps.getOrNull(1)),
        isStopping = text(StyleKey.SCROLL_SNAP_STOP) == "always",
        isInitialTarget = text(StyleKey.SCROLL_INITIAL_TARGET) == "nearest",
        touch = touch?.stringsOrEmpty()?.mapNotNull { wordOf<TouchWay>(it) }?.toSet()
      )
    }

    private val CONTAINED = setOf("contain", "none")
  }
}
