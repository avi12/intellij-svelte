package com.avi12.intellijsvelte.ui.layout.flex

import com.avi12.intellijsvelte.ui.style.Align
import com.avi12.intellijsvelte.ui.style.AlignKeyword
import com.avi12.intellijsvelte.ui.style.OverflowSafety

/** Which way things flow along an axis, against the way its text is read. */
internal data class FlowAxis(
  /** Whether it is the axis text runs along (across the panel), and not the one lines of text stack on. */
  val isInline: Boolean,
  val isRightToLeft: Boolean = false,
  /** `row-reverse`, `column-reverse` or `wrap-reverse`. */
  val isReverse: Boolean = false
) {
  /** Whether the flow starts at the right or at the bottom. */
  val isFlipped: Boolean
    get() = isReverse != (isInline && isRightToLeft)
}

private enum class Edge { START, CENTER, END }

private fun edgeOf(
  keyword: AlignKeyword,
  axis: FlowAxis
): Edge? =
  when (keyword) {
    AlignKeyword.CENTER -> Edge.CENTER

    AlignKeyword.FLEX_START -> Edge.START

    AlignKeyword.FLEX_END -> Edge.END

    AlignKeyword.START, AlignKeyword.SELF_START -> Edge.START.turned(axis.isReverse)

    AlignKeyword.END, AlignKeyword.SELF_END -> Edge.END.turned(axis.isReverse)

    // Down a column neither is a side: both are its start
    AlignKeyword.LEFT -> Edge.START.turned(axis.isFlipped.takeIf { axis.isInline } ?: axis.isReverse)

    AlignKeyword.RIGHT -> Edge.END.turned(axis.isFlipped.takeIf { axis.isInline } ?: !axis.isReverse)

    else -> null
  }

private fun Edge.turned(isTurned: Boolean) =
  when {
    !isTurned -> this
    this == Edge.START -> Edge.END
    this == Edge.END -> Edge.START
    else -> this
  }

/** `justify-content` or `align-content` along [axis]; [normal] is what `normal` stands for there. */
internal fun packingOf(
  align: Align,
  axis: FlowAxis,
  normal: Distribution
): Packing {
  val distribution =
    when (edgeOf(align.keyword, axis)) {
      Edge.START -> Distribution.START
      Edge.CENTER -> Distribution.CENTER
      Edge.END -> Distribution.END
      null -> distributionOf(align.keyword, normal)
    }
  return Packing(distribution, align.safety == OverflowSafety.UNSAFE)
}

private fun distributionOf(
  keyword: AlignKeyword,
  normal: Distribution
): Distribution =
  when (keyword) {
    AlignKeyword.SPACE_BETWEEN -> Distribution.SPACE_BETWEEN
    AlignKeyword.SPACE_AROUND -> Distribution.SPACE_AROUND
    AlignKeyword.SPACE_EVENLY -> Distribution.SPACE_EVENLY
    AlignKeyword.STRETCH -> Distribution.STRETCH
    AlignKeyword.BASELINE -> Distribution.START
    AlignKeyword.LAST_BASELINE -> Distribution.END
    else -> normal
  }

/** Where `align-self` (or a `justify-self`) puts a child across [axis], its own text read [isOwnRightToLeft]. */
internal fun placeOf(
  align: Align,
  axis: FlowAxis,
  isOwnRightToLeft: Boolean = axis.isRightToLeft
): CrossPlace {
  val isOwnSide = align.keyword == AlignKeyword.SELF_START || align.keyword == AlignKeyword.SELF_END
  val isOtherWay = isOwnSide && axis.isInline && isOwnRightToLeft != axis.isRightToLeft
  return when (edgeOf(align.keyword, axis)?.turned(isOtherWay)) {
    Edge.START -> {
      CrossPlace.START
    }

    Edge.CENTER -> {
      CrossPlace.CENTER
    }

    Edge.END -> {
      CrossPlace.END
    }

    null -> {
      when (align.keyword) {
        AlignKeyword.BASELINE -> CrossPlace.BASELINE
        AlignKeyword.LAST_BASELINE -> CrossPlace.LAST_BASELINE
        else -> CrossPlace.STRETCH
      }
    }
  }
}
