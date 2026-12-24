package com.avi12.intellijsvelte.ui.layout.columns

import com.avi12.intellijsvelte.ui.layout.Arrangement
import com.avi12.intellijsvelte.ui.layout.LayoutItem
import com.avi12.intellijsvelte.ui.layout.columnGapIn
import com.avi12.intellijsvelte.ui.layout.gaps.Gaps
import com.avi12.intellijsvelte.ui.layout.gaps.columnGaps
import com.avi12.intellijsvelte.ui.layout.rowGapIn
import com.avi12.intellijsvelte.ui.layout.scaled
import com.avi12.intellijsvelte.ui.style.Style
import java.awt.Dimension
import java.awt.Rectangle
import kotlin.math.roundToInt

/** The size of the IDE's text, which one `em` is where no style sets another. */
private const val DEFAULT_FONT_SIZE = 13

/**
 * `column-count` and `column-width`: the children fill one column after another, each laid out in its column by [flow]
 * as in a panel of its own. A child that spans the columns ends the ones before it and starts new ones below.
 */
internal class ColumnsArrangement(
  private val panel: Style,
  private val items: List<LayoutItem>,
  private val flow: (List<LayoutItem>) -> Arrangement
) : Arrangement {
  private val columns = panel.columns
  private val columnWidth = columns.width?.let { scaled(it.roundToInt()) }

  private fun gapIn(width: Int?): Int =
    panel.columnGapIn(width).takeIf { columns.hasGap } ?: scaled(panel.fontSize ?: DEFAULT_FONT_SIZE)

  private fun gridIn(width: Int) = ColumnGrid.of(width, columns.count, columnWidth, gapIn(width))

  /** The rows of columns in a panel [width] pixels wide, and [height] tall when that is known. */
  private fun rowsIn(
    width: Int,
    height: Int?
  ): List<ColumnRow> {
    val limits =
      ColumnLimits(
        room = height,
        height = columns.height?.let { scaled(it.roundToInt()) },
        isWrapping = columns.isWrapping,
        isFilledInTurn = columns.isFilledInTurn,
        rowGap = panel.rowGapIn(null)
      )
    return ColumnRows(gridIn(width), width, limits, flow).of(items)
  }

  override fun sizeAt(width: Int?): Dimension {
    val held = width ?: naturalWidth()
    return Dimension(held, rowsIn(held, null).lastOrNull()?.let { it.top + it.height } ?: 0)
  }

  // As wide as its columns with what each asks for, or as the width they are to have
  private fun naturalWidth(): Int {
    val (across, inside) = items.partition { it.style.flow.isAcrossColumns }
    val count = columns.count ?: 1
    val each = columnWidth ?: widest(inside)
    return maxOf(each * count + gapIn(null) * (count - 1), widest(across))
  }

  private fun widest(children: List<LayoutItem>) = children.maxOfOrNull { flow(listOf(it)).sizeAt(null).width } ?: 0

  override fun leastAt(width: Int?): Dimension {
    val least = items.maxOfOrNull { flow(listOf(it)).leastAt(null).width } ?: 0
    val count = columns.count.takeIf { columnWidth == null } ?: 1
    val narrow = least * count + gapIn(null) * (count - 1)
    return Dimension(narrow, sizeAt(width ?: narrow).height)
  }

  override fun arrange(
    content: Rectangle,
    isHeightKnown: Boolean
  ) {
    val grid = gridIn(content.width)
    for (row in rowsIn(content.width, content.height.takeIf { isHeightKnown })) {
      row.columns.forEachIndexed { index, column ->
        val width = content.width.takeIf { row.isSpanning } ?: grid.width
        val left = grid.start(index)
        val mirrored = (content.width - left - width).takeIf { panel.box.isRightToLeft }
        val height = flow(column).sizeAt(width).height
        flow(column).arrange(
          Rectangle(content.x + (mirrored ?: left), content.y + row.top, width, height),
          isHeightKnown = false
        )
      }
    }
  }

  override fun gapsIn(size: Dimension): Gaps = columnGaps(gridIn(size.width), rowsIn(size.width, size.height))

  override fun baselineAt(
    size: Dimension,
    isLast: Boolean
  ): Int? {
    val rows = rowsIn(size.width, size.height)
    val row = rows.lastOrNull().takeIf { isLast } ?: rows.firstOrNull() ?: return null
    val width = size.width.takeIf { row.isSpanning } ?: gridIn(size.width).width
    return flow(row.columns.first()).baselineAt(Dimension(width, row.height), isLast)?.let { it + row.top }
  }
}
