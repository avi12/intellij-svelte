package com.avi12.intellijsvelte.ui.layout.columns

import com.avi12.intellijsvelte.ui.layout.Arrangement
import com.avi12.intellijsvelte.ui.layout.LayoutItem

/** One row of columns, each with its children, or a child across them all. */
internal class ColumnRow(
  val columns: List<List<LayoutItem>>,
  val top: Int,
  val height: Int,
  val isSpanning: Boolean
)

/** How tall columns may be, in pixels, and what happens to what does not fit. */
internal class ColumnLimits(
  /** The height of the panel, when it has one of its own. */
  val room: Int?,
  /** `column-height`. */
  val height: Int?,
  /** Whether columns past the last one start a new row, each row as tall as [height]. */
  val isWrapping: Boolean,
  val isFilledInTurn: Boolean,
  val rowGap: Int
)

/** Stacks the rows of columns of a panel [width] pixels wide. */
internal class ColumnRows(
  private val grid: ColumnGrid,
  private val width: Int,
  private val limits: ColumnLimits,
  private val flow: (List<LayoutItem>) -> Arrangement
) {
  private val rows = mutableListOf<ColumnRow>()
  private val waiting = mutableListOf<LayoutItem>()
  private var top = 0

  fun of(items: List<LayoutItem>): List<ColumnRow> {
    for (item in items) {
      if (item.style.flow.isAcrossColumns) {
        flush(isLast = false)
        add(listOf(listOf(item)), flow(listOf(item)).sizeAt(width).height, isSpanning = true)
      } else {
        waiting += item
      }
    }
    flush(isLast = true)
    return rows
  }

  private fun add(
    columns: List<List<LayoutItem>>,
    height: Int,
    isSpanning: Boolean
  ) {
    rows += ColumnRow(columns, top, height, isSpanning)
    top += height
  }

  private fun flush(isLast: Boolean) {
    if (waiting.isEmpty()) {
      return
    }
    filled(waiting.toList(), isLast).forEachIndexed { index, row ->
      top += limits.rowGap.takeIf { index > 0 } ?: 0
      val tall = row.maxOf { flow(it).sizeAt(grid.width).height }
      add(row, limits.height.takeIf { limits.isWrapping } ?: tall, isSpanning = false)
    }
    waiting.clear()
  }

  // The columns of each row: filled in turn to the height there is, or balanced when nothing says how tall they are
  private fun filled(
    children: List<LayoutItem>,
    isLast: Boolean
  ): List<List<List<LayoutItem>>> {
    val joints = children.zipWithNext { child, next -> child.style.flow.joinTo(next.style.flow) }
    val fill = ColumnFill(children.map { flow(listOf(it)).sizeAt(grid.width).height }, joints)
    val isRowed = limits.isWrapping && limits.height != null
    val left = limits.room?.let { (it - top).coerceAtLeast(0) }?.takeIf { !isRowed }
    val most = listOfNotNull(limits.height, left).minOrNull()
    val balanced = fill.balancedHeight(grid.count)
    val height = most?.takeIf { limits.isFilledInTurn && isLast } ?: minOf(balanced, most ?: balanced)
    val columns = fill.upTo(height).map { range -> range.map { children[it] } }
    return columns.chunked(grid.count.takeIf { isRowed } ?: columns.size.coerceAtLeast(1))
  }
}
