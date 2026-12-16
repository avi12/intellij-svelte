package com.avi12.intellijsvelte.ui.layout

import java.awt.Component
import java.awt.Container
import java.awt.GridBagConstraints
import java.awt.Rectangle

/** Places the children of a panel that is short of its preferred size, fitting each axis by [fitLine]. */
internal class ShortArrangement(
  private val cells: Map<Component, Cell>,
  private val constraintsOf: (Component) -> GridBagConstraints
) {
  /** A grid short on either axis: its columns and its rows are each fitted by [fitLine], so none drops to its minimum. */
  fun grid(
    parent: Container,
    children: List<Component>
  ) {
    val edge = parent.insets
    val items =
      children.map {
        GridItem(
          cells.getValue(it),
          it.preferredSize,
          it.minimumSize,
          constraintsOf(it).insets
        )
      }
    val columns = gridSegments(items, isRow = true)
    val rows = gridSegments(items, isRow = false)
    val widths = fitLine(columns, parent.width - edge.total(true))
    val heights = fitLine(rows, parent.height - edge.total(false))
    val xs = segmentStarts(edge.left, widths, columns)
    val ys = segmentStarts(edge.top, heights, rows)
    children.forEachIndexed { index, child ->
      val item = items[index]
      val slot =
        Rectangle(
          xs[item.cell.column] + item.margins.left,
          ys[item.cell.row] + item.margins.top,
          spanned(widths, columns, item.cell.column, item.cell.columnSpan),
          spanned(heights, rows, item.cell.row, item.cell.rowSpan)
        )
      child.bounds = placed(child, item.cell, slot)
    }
  }

  // The tracks a child covers, and the margins between them
  private fun spanned(
    lengths: List<Int>,
    segments: List<Segment>,
    first: Int,
    span: Int
  ): Int =
    (first until first + span).sumOf { lengths[it] } + (first until first + span - 1).sumOf { segments[it].margin }

  fun line(
    parent: Container,
    children: List<Component>,
    line: List<Cell>,
    isRow: Boolean
  ) {
    val edge = parent.insets
    val margins = children.map { constraintsOf(it).insets }
    val segments =
      children.mapIndexed { index, child ->
        val cell = line[index]
        Segment(
          preferred = child.preferredSize.along(isRow),
          minimum = child.minimumSize.along(isRow),
          weight = cell.weightX.takeIf { isRow } ?: cell.weightY,
          margin = margins[index].total(isRow),
          shrink = cell.style.shrink
        )
      }
    val inner = Rectangle(edge.left, edge.top, parent.width - edge.total(true), parent.height - edge.total(false))
    val lengths = fitLine(segments, inner.width.takeIf { isRow } ?: inner.height)
    var position = inner.x.takeIf { isRow } ?: inner.y
    children.forEachIndexed { index, child ->
      val margin = margins[index]
      val slot =
        if (isRow) {
          Rectangle(position + margin.left, inner.y + margin.top, lengths[index], inner.height - margin.total(false))
        } else {
          Rectangle(inner.x + margin.left, position + margin.top, inner.width - margin.total(true), lengths[index])
        }
      child.bounds = placed(child, line[index], slot)
      position += lengths[index] + margin.total(isRow)
    }
  }

  private fun placed(
    child: Component,
    cell: Cell,
    slot: Rectangle
  ): Rectangle {
    val size = child.preferredSize
    val isWide = cell.fill == CellFill.HORIZONTAL || cell.fill == CellFill.BOTH
    val isTall = cell.fill == CellFill.VERTICAL || cell.fill == CellFill.BOTH
    val width = slot.width.takeIf { isWide } ?: minOf(size.width, slot.width)
    val height = slot.height.takeIf { isTall } ?: minOf(size.height, slot.height)
    return Rectangle(
      slot.x + alignedOffset(cell.anchor.horizontal, slot.width - width),
      slot.y + alignedOffset(cell.anchor.vertical, slot.height - height),
      width.coerceAtLeast(0),
      height.coerceAtLeast(0)
    )
  }
}
