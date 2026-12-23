package com.avi12.intellijsvelte.ui.layout.flex

/** Where a child sits across its line, in the direction lines stack. */
internal enum class CrossPlace {
  START,
  CENTER,
  END,
  STRETCH,
  BASELINE,
  LAST_BASELINE;

  val isBaseline: Boolean
    get() = this == BASELINE || this == LAST_BASELINE
}

/** The margins of a child along one axis, in pixels; an automatic one takes the space that is left. */
internal data class AxisMargins(
  val before: Int = 0,
  val after: Int = 0,
  val isBeforeAuto: Boolean = false,
  val isAfterAuto: Boolean = false
) {
  val total: Int
    get() = before + after

  val autoCount: Int
    get() = listOf(isBeforeAuto, isAfterAuto).count { it }

  fun flipped() = AxisMargins(after, before, isAfterAuto, isBeforeAuto)

  /** What an automatic margin of [share] pixels makes of the side before the child. */
  fun beforeWith(share: Double): Double = share.takeIf { isBeforeAuto } ?: before.toDouble()

  fun afterWith(share: Double): Double = share.takeIf { isAfterAuto } ?: after.toDouble()

  fun without(
    isBefore: Boolean,
    isAfter: Boolean
  ) = AxisMargins(
    before.takeIf { !isBefore } ?: 0,
    after.takeIf { !isAfter } ?: 0,
    isBeforeAuto && !isBefore,
    isAfterAuto && !isAfter
  )
}

/** What one child asks along the direction of its panel (main) and across it (cross); every size is of its border box. */
internal data class FlexItem(
  /** Its flex base size: where growing and shrinking start from. */
  val base: Int,
  val least: Int = 0,
  val most: Int = Int.MAX_VALUE,
  val grow: Double = 0.0,
  val shrink: Double = 1.0,
  val mainMargins: AxisMargins = AxisMargins(),
  val crossMargins: AxisMargins = AxisMargins(),
  val place: CrossPlace = CrossPlace.STRETCH,
  /** Whether it may go past both edges of its line rather than keep its start in view. */
  val isUnsafe: Boolean = false,
  /** `visibility: collapse`: it takes no length, and still says how thick its line is. */
  val isCollapsed: Boolean = false,
  /** Its cross size at a main size, with [room] pixels for it across when that is known. */
  val crossAt: (main: Int, room: Int?) -> Int = { _, _ -> 0 },
  /** Its cross size when it fills [room] pixels across its line, or null when it has a size of its own. */
  val stretchTo: (main: Int, room: Int) -> Int? = { _, room -> room },
  /** How far its (first or last) baseline is below its top, or null when it has none. */
  val baselineAt: (main: Int, cross: Int) -> Int? = { _, _ -> null }
) {
  /** Its base size, held between its least and its most: what a line is filled by. */
  val hypothetical: Int
    get() = base.coerceAtMost(most).coerceAtLeast(least)

  /** What it takes on its line before the line is fitted. */
  val length: Int
    get() = hypothetical.takeIf { !isCollapsed } ?: 0

  val marginsAlong: Int
    get() = mainMargins.total.takeIf { !isCollapsed } ?: 0

  /** How far the baseline it stands on is below the top of its margins, or null when it stands on none. */
  fun ascent(
    main: Int,
    cross: Int
  ): Int? {
    // A child with no text stands on the baseline with its lower edge
    val below = baselineAt(main, cross) ?: cross
    return (crossMargins.before + below).takeIf { place.isBaseline }
  }
}
