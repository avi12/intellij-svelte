package com.avi12.intellijsvelte.ui.layout.position

import com.avi12.intellijsvelte.ui.layout.flex.AxisMargins
import com.avi12.intellijsvelte.ui.layout.grid.Stretch
import com.avi12.intellijsvelte.ui.layout.isAutomatic
import com.avi12.intellijsvelte.ui.style.position.AreaSpan

/** Where a positioned box sits between its two insets along one axis. */
internal enum class InsetAlign {
  /** What the area says, or filling the room between two insets. */
  NORMAL,
  START,
  CENTER,
  END,
  STRETCH,
  ANCHOR_CENTER
}

/** One axis of a positioned box, in pixels of the component it is placed in. */
internal data class AxisRequest(
  /** The block its insets are measured from: its containing block, or the area beside its anchor. */
  val block: Stretch,
  /** The containing block itself, which a box beside an anchor stays in when it can. */
  val whole: Stretch,
  val before: Double?,
  val after: Double?,
  val margins: AxisMargins,
  val align: InsetAlign = InsetAlign.NORMAL,
  val span: AreaSpan? = null,
  val anchor: Stretch? = null,
  /** Where the box is when neither inset is given. */
  val rest: InsetAlign = InsetAlign.START
) {
  val start: Double
    get() = block.start + (before ?: 0.0) + margins.before

  /** What the insets and the margins leave. */
  val room: Double
    get() = block.length - (before ?: 0.0) - (after ?: 0.0) - margins.total

  // With an inset left open and nothing to align by, the box keeps to the side that is given
  val isPinned: Boolean
    get() = span == null && align != InsetAlign.ANCHOR_CENTER && (before == null || after == null)

  /** Whether a box with no size of its own fills the room. */
  val isFilling: Boolean
    get() {
      val isStretched = align == InsetAlign.STRETCH || (align == InsetAlign.NORMAL && span == null)
      return !isPinned && isStretched && !margins.isAutomatic
    }

  /** Where a box of [length] starts. */
  fun startOf(length: Int): Double {
    val free = room - length
    if (isPinned) {
      return when {
        before != null -> start
        after != null -> start + free
        else -> start + aligned(free, length, rest)
      }
    }
    val isShared = margins.isAutomatic && free > 0 && span == null
    if (isShared) {
      return start + autoMargin(free)
    }
    val placed = start + aligned(free, length, align.takeUnless { it == InsetAlign.NORMAL } ?: towardsAnchor())
    val isBeside = span != null || align == InsetAlign.ANCHOR_CENTER
    return when {
      isBeside -> keptIn(placed, length)
      else -> placed
    }
  }

  private fun autoMargin(free: Double) =
    when {
      margins.isBeforeAuto && margins.isAfterAuto -> free / 2
      margins.isBeforeAuto -> free
      else -> 0.0
    }

  private fun aligned(
    free: Double,
    length: Int,
    place: InsetAlign
  ): Double =
    when (place) {
      InsetAlign.CENTER -> free / 2
      InsetAlign.END -> free
      InsetAlign.ANCHOR_CENTER -> anchor?.let { it.start + (it.length - length) / 2.0 - start } ?: (free / 2)
      else -> 0.0
    }

  // One inset given, the box goes to it; else it goes to the side its anchor is at
  private fun towardsAnchor(): InsetAlign =
    when {
      span == null -> InsetAlign.START
      before != null && after == null -> InsetAlign.START
      before == null && after != null -> InsetAlign.END
      span == AreaSpan.ALL -> InsetAlign.ANCHOR_CENTER
      span == AreaSpan.CENTER -> InsetAlign.CENTER
      span.isBefore -> InsetAlign.END
      else -> InsetAlign.START
    }

  private fun keptIn(
    placed: Double,
    length: Int
  ): Double {
    val first = whole.start + margins.before.toDouble()
    val last = whole.start + whole.length - margins.after - length.toDouble()
    return placed.coerceAtMost(maxOf(first, last)).coerceAtLeast(first)
  }
}

/** The stretch of one axis an area covers, given the block and the anchor in it. */
internal fun AreaSpan.within(
  block: Stretch,
  anchor: Stretch
): Stretch {
  val anchorEnd = anchor.start + anchor.length
  val start =
    when {
      isBefore -> minOf(block.start, anchor.start)
      isBeside -> anchor.start
      else -> anchorEnd
    }
  val end =
    when {
      isAfter -> maxOf(block.start + block.length, anchorEnd)
      isBeside -> anchorEnd
      else -> anchor.start
    }
  return Stretch(start, end - start)
}
