package com.avi12.intellijsvelte.ui.layout.flex

import com.avi12.intellijsvelte.ui.layout.FlowBox
import com.avi12.intellijsvelte.ui.layout.Room
import com.avi12.intellijsvelte.ui.layout.columnGapIn
import com.avi12.intellijsvelte.ui.layout.rowGapIn
import com.avi12.intellijsvelte.ui.style.AlignKeyword
import com.avi12.intellijsvelte.ui.style.Display
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.TrimmedSide
import com.avi12.intellijsvelte.ui.style.Visibility
import com.avi12.intellijsvelte.ui.style.Wrap

/** Which way a flex or a block panel lays its children out, and the rules its style sets for them. */
internal class PanelFlow(
  val panel: Style
) {
  /** A block panel is a column that never wraps. */
  val isBlock = panel.display != Display.FLEX
  val isRow = !isBlock && panel.direction.isRow
  val isWrapping = !isBlock && panel.wrap != Wrap.NOWRAP
  val main = FlowAxis(isRow, panel.box.isRightToLeft, !isBlock && panel.direction.isReverse)
  val cross = FlowAxis(!isRow, panel.box.isRightToLeft, isWrapping && panel.wrap.isReverse)

  /** What a row takes, or else what a column does. */
  fun <T> along(
    row: T,
    column: T
  ): T =
    when {
      isRow -> row
      else -> column
    }

  /** Whether a child gives up its length along the panel. */
  fun isCollapsed(box: FlowBox): Boolean = !isBlock && box.style.box.visibility == Visibility.COLLAPSE

  fun rulesFor(room: Room): FlexRules {
    val alignment = panel.alignment
    // The children of a block panel are its lines, so `align-content` packs them
    val packed = alignment.alignContent.takeIf { isBlock && it.keyword != AlignKeyword.NORMAL }
    val rowGap = panel.rowGapIn(room.height)
    val columnGap = panel.columnGapIn(room.width)
    return FlexRules(
      main = along(room.width, room.height),
      cross = along(room.height, room.width),
      mainGap = along(columnGap, rowGap),
      crossGap = along(rowGap, columnGap),
      wrap = panel.wrap.takeIf { isWrapping } ?: Wrap.NOWRAP,
      justify = packingOf(packed ?: alignment.justifyContent, main, Distribution.START),
      lines = packingOf(alignment.alignContent, cross, Distribution.STRETCH),
      trim = trim(),
      isMainFlipped = main.isFlipped,
      isCrossFlipped = cross.isFlipped
    )
  }

  private fun trim(): Trim {
    val sides = panel.box.marginTrim
    val (mainBefore, mainAfter) = sidesOf(main)
    val (crossBefore, crossAfter) = sidesOf(cross)
    return Trim(mainBefore in sides, mainAfter in sides, crossBefore in sides, crossAfter in sides)
  }

  private fun sidesOf(axis: FlowAxis): List<TrimmedSide> {
    val inline = listOf(TrimmedSide.INLINE_START, TrimmedSide.INLINE_END)
    val inOrder = inline.takeIf { axis.isInline } ?: listOf(TrimmedSide.BLOCK_START, TrimmedSide.BLOCK_END)
    return inOrder.reversed().takeIf { axis.isReverse } ?: inOrder
  }
}
