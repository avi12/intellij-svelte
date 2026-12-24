package com.avi12.intellijsvelte.ui.layout.flex

import com.avi12.intellijsvelte.ui.style.Wrap

/** What the panel says: the room it has, its gaps, how it wraps, and how it packs its lines and what is on them. */
internal data class FlexRules(
  /** The room along the panel's direction; null when the panel is as long as its children. */
  val main: Int?,
  /** The room across it; null when the lines decide. */
  val cross: Int? = null,
  val mainGap: Int = 0,
  val crossGap: Int = 0,
  val wrap: Wrap = Wrap.NOWRAP,
  val justify: Packing = Packing(),
  val lines: Packing = Packing(Distribution.STRETCH),
  val trim: Trim = Trim(),
  /** Whether the first child is at the far end: `row-reverse`, or a row read from right to left. */
  val isMainFlipped: Boolean = false,
  /** Whether the first line is at the far side: `wrap-reverse`, or a column read from right to left. */
  val isCrossFlipped: Boolean = false
) {
  val isWrapping: Boolean
    get() = wrap != Wrap.NOWRAP
}

/** The margins `margin-trim` takes off the children at the edges of their panel, in the direction things flow. */
internal data class Trim(
  val isMainBefore: Boolean = false,
  val isMainAfter: Boolean = false,
  val isCrossBefore: Boolean = false,
  val isCrossAfter: Boolean = false
)

/** Where a child goes, from the content's top left corner. */
internal data class FlexBox(
  val main: Int,
  val cross: Int,
  val mainSize: Int,
  val crossSize: Int
)

/** The children of one line, by their place in the list, and where the line is across the panel. */
internal data class FlexLine(
  val items: IntRange,
  val cross: Int,
  val thickness: Int
)

/** Every child's place, how long the longest line is and how far the lines reach across. */
internal data class FlexPlaces(
  val boxes: List<FlexBox>,
  val mainExtent: Int,
  val crossExtent: Int,
  val lines: List<FlexLine> = emptyList()
)
