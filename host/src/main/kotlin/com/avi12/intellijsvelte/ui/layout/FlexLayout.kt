package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.ui.style.Alignment
import com.avi12.intellijsvelte.ui.style.StyleApplier
import java.awt.Component
import java.awt.Container
import java.awt.GridBagLayout
import java.awt.Rectangle
import javax.swing.JComponent

/**
 * A `GridBagLayout` that does not give every child its minimum size when the panel is short of its preferred size:
 * a single row or column is then fitted by [fitLine], each axis on its own. Grids, and lines with room, are left to
 * the superclass.
 */
internal class FlexLayout : GridBagLayout() {
  private val cells = HashMap<Component, Cell>()

  // The parent width (CSS pixels) each child's percent sizes were last resolved against
  private val resolvedAgainst = HashMap<Component, Int>()

  fun setCell(
    child: Component,
    cell: Cell
  ) {
    cells[child] = cell
    resolvedAgainst.remove(child)
    setConstraints(child, cell.toConstraints())
  }

  override fun removeLayoutComponent(comp: Component) {
    cells.remove(comp)
    resolvedAgainst.remove(comp)
    super.removeLayoutComponent(comp)
  }

  override fun arrangeGrid(parent: Container) {
    resolveShares(parent)
    arrange(parent)
    holdShares(parent)
  }

  /** What a percent width asks for is known once the parent has a width: it becomes the child's pixel sizes. */
  private fun resolveShares(parent: Container) {
    val available = WidthShare.css(parent.width - parent.insets.total(true))
    val hasNoWidth = available <= 0
    if (hasNoWidth) {
      return
    }
    for ((child, cell) in cells) {
      val isStale = cell.style.hasWidthShare && resolvedAgainst[child] != available
      val isStaleComponent = isStale && child is JComponent
      if (isStaleComponent) {
        resolvedAgainst[child] = available
        StyleApplier.applySizes(child, WidthShare.resolve(cell.style, available))
      }
    }
  }

  // A component that answers its own preferred size (wrapping text) gets the share by its bounds instead
  private fun holdShares(parent: Container) {
    val available = WidthShare.css(parent.width - parent.insets.total(true))
    for (child in parent.components.filter { it.isVisible }) {
      val cell = cells[child]?.takeIf { it.style.hasWidthShare && available > 0 } ?: continue
      val bounds = child.bounds
      val width = WidthShare.widthOf(cell.style, WidthShare.resolve(cell.style, available), bounds.width)
      val isResized = width != bounds.width
      if (isResized) {
        val shift = offset(cell.anchor.horizontal, bounds.width - width)
        child.setBounds(bounds.x + shift, bounds.y, width, bounds.height)
      }
    }
  }

  private fun arrange(parent: Container) {
    val wanted = preferredLayoutSize(parent)
    val isShort = parent.width < wanted.width || parent.height < wanted.height
    val children = parent.components.filter { it.isVisible }
    val line = children.mapNotNull { cells[it] }
    val isRow = line.all { it.row == 0 }
    val isLine = line.size == children.size && (isRow || line.all { it.column == 0 })
    if (!isShort) {
      super.arrangeGrid(parent)
      return
    }
    if (isLine) {
      arrangeLine(parent, children, line, isRow)
      return
    }
    arrangeCells(parent, children.filter { it in cells })
  }

  /** A grid short on either axis: its columns and its rows are each fitted by [fitLine], so none drops to its minimum. */
  private fun arrangeCells(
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
          getConstraints(it).insets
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
          widths[item.cell.column],
          heights[item.cell.row]
        )
      child.bounds = placed(child, item.cell, slot)
    }
  }

  private fun arrangeLine(
    parent: Container,
    children: List<Component>,
    line: List<Cell>,
    isRow: Boolean
  ) {
    val edge = parent.insets
    val margins = children.map { getConstraints(it).insets }
    val segments =
      children.mapIndexed { index, child ->
        val cell = line[index]
        Segment(
          preferred = child.preferredSize.along(isRow),
          minimum = child.minimumSize.along(isRow),
          weight = cell.weightX.takeIf { isRow } ?: cell.weightY,
          margin = margins[index].total(isRow)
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
      slot.x + offset(cell.anchor.horizontal, slot.width - width),
      slot.y + offset(cell.anchor.vertical, slot.height - height),
      width.coerceAtLeast(0),
      height.coerceAtLeast(0)
    )
  }

  private fun offset(
    alignment: Alignment,
    spare: Int
  ): Int =
    when (alignment) {
      Alignment.CENTER -> spare / 2
      Alignment.END -> spare
      else -> 0
    }
}
