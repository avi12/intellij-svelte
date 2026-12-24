package com.avi12.intellijsvelte.ui.layout.gaps

import com.avi12.intellijsvelte.ui.layout.grid.Stretch

/** The part of a gap beside one cell on each side. */
internal data class GapSegment(
  val along: Stretch,
  /** Whether a child lies across the gap here, so nothing can be drawn. */
  val isCovered: Boolean = false,
  /** Whether there is a child on each side. */
  val hasBefore: Boolean = true,
  val hasAfter: Boolean = true
)

/** Where one or more gaps of the other direction meet a gap, between two of its segments. */
internal data class GapJunction(
  val along: Stretch,
  /** Whether a child lies over the whole crossing. */
  val isCovered: Boolean = false,
  /** Whether a child on each side runs past the crossing, so no other gap is seen there. */
  val isFlanked: Boolean = false,
  /** Which gap of the other direction it is, for the width of its line. */
  val crossing: Int = 0,
  val crossingCount: Int = 1
)

/** One gap between two columns (or two rows) of a panel: a band [across] it and what it passes along the way. */
internal data class Gap(
  val isBetweenColumns: Boolean,
  /** Which gap of its direction it is, of how many: what picks its line from a list. */
  val index: Int,
  val count: Int,
  val across: Stretch,
  val segments: List<GapSegment>,
  /** One between each two segments. */
  val junctions: List<GapJunction> = emptyList()
)

/** How the kind of a panel reads `normal`. */
internal enum class GapKind {
  GRID,
  FLEX,
  COLUMNS
}

/** Every gap of a panel, in pixels of its content. */
internal data class Gaps(
  val kind: GapKind,
  val all: List<Gap>
)
