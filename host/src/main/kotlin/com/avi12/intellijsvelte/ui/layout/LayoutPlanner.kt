package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.ui.style.Alignment
import com.avi12.intellijsvelte.ui.style.Direction
import com.avi12.intellijsvelte.ui.style.Display
import com.avi12.intellijsvelte.ui.style.Edges
import com.avi12.intellijsvelte.ui.style.Style

internal enum class CellFill { NONE, HORIZONTAL, VERTICAL, BOTH }

/** Where a child sits inside its cell, per axis. */
internal data class CellAnchor(
  val horizontal: Alignment,
  val vertical: Alignment
)

/** Where one child goes in a grid of cells, how it takes the spare space, and the space around it (CSS pixels). */
internal data class Cell(
  val column: Int,
  val row: Int,
  val weightX: Double,
  val weightY: Double,
  val fill: CellFill,
  val anchor: CellAnchor,
  val insets: Edges,
  /** The child's own style: what the layout still resolves against the panel (a width in percent). */
  val style: Style = Style()
)

/** What a child asks along one axis of its cell. */
private data class Slot(
  val weight: Double,
  val anchor: Alignment,
  val isFilled: Boolean
)

/**
 * Turns a panel's CSS and its children's into cells. `display: flex` lays children along `flex-direction`
 * (a row by default), `block` stacks them, `grid` fills `grid-template-columns` row by row. A child with
 * `flex-grow` shares the spare space; when none grows, `justify-content` packs the children at the start, the
 * middle or the end, by giving the spare space to the cell at the other side of them.
 */
internal object LayoutPlanner {
  fun plan(
    panel: Style,
    children: List<Style>
  ): List<Cell> =
    when (panel.display) {
      Display.GRID -> gridCells(panel, children)
      Display.FLEX -> flexCells(panel, children, panel.direction == Direction.ROW)
      else -> flexCells(panel, children, false)
    }

  private fun flexCells(
    panel: Style,
    children: List<Style>,
    isRow: Boolean
  ): List<Cell> {
    val hasGrowing = children.any { it.grow > 0 }
    val gap = panel.columnGap.takeIf { isRow } ?: panel.rowGap
    return children.mapIndexed { index, child ->
      // `align-self` replaces the panel's `align-items` for this child
      val across = child.alignSelf ?: panel.alignItems
      val cross = Slot(1.0, across, across == Alignment.STRETCH)
      val packing = Packing(panel.justifyContent, index, children.lastIndex)
      val main =
        if (hasGrowing) {
          Slot(child.grow, Alignment.START, child.grow > 0)
        } else {
          Slot(packing.weight, packing.anchor, false)
        }
      val gapBefore = gap.takeIf { index > 0 } ?: 0
      cell(index, isRow, main, cross, child.margin.addBefore(isRow, gapBefore)).copy(style = child)
    }
  }

  // With nothing growing, the spare space goes to the cell on the far side of the packed children.
  private class Packing(
    justify: Alignment,
    index: Int,
    last: Int
  ) {
    private val isFirst = index == 0
    private val isLast = index == last
    private val isAlone = isFirst && isLast
    val weight: Double
    val anchor: Alignment

    init {
      val (weightValue, anchorValue) =
        when {
          justify == Alignment.CENTER && isAlone -> 1.0 to Alignment.CENTER
          justify == Alignment.CENTER && isFirst -> 1.0 to Alignment.END
          justify == Alignment.CENTER && isLast -> 1.0 to Alignment.START
          justify == Alignment.END && isFirst -> 1.0 to Alignment.END
          justify == Alignment.START && isLast -> 1.0 to Alignment.START
          else -> 0.0 to Alignment.START
        }
      weight = weightValue
      anchor = anchorValue
    }
  }

  private fun cell(
    position: Int,
    isRow: Boolean,
    main: Slot,
    cross: Slot,
    insets: Edges
  ): Cell {
    val horizontal = main.takeIf { isRow } ?: cross
    val vertical = cross.takeIf { isRow } ?: main
    return Cell(
      column = position.takeIf { isRow } ?: 0,
      row = position.takeIf { !isRow } ?: 0,
      weightX = horizontal.weight,
      weightY = vertical.weight,
      fill = fillOf(horizontal.isFilled, vertical.isFilled),
      anchor = CellAnchor(horizontal.anchor, vertical.anchor),
      insets = insets
    )
  }

  private fun fillOf(
    isHorizontal: Boolean,
    isVertical: Boolean
  ): CellFill =
    when {
      isHorizontal && isVertical -> CellFill.BOTH
      isHorizontal -> CellFill.HORIZONTAL
      isVertical -> CellFill.VERTICAL
      else -> CellFill.NONE
    }

  private fun gridCells(
    panel: Style,
    children: List<Style>
  ): List<Cell> {
    val columns = panel.columnWeights.size
    val hasGrowing = children.any { it.grow > 0 }
    val lastRow = children.lastIndex / columns
    return children.mapIndexed { index, child ->
      val column = index % columns
      val row = index / columns
      val isTall = child.grow > 0 || (!hasGrowing && row == lastRow)
      Cell(
        column = column,
        row = row,
        weightX = panel.columnWeights[column],
        weightY = 1.0.takeIf { isTall } ?: 0.0,
        fill = CellFill.BOTH.takeIf { child.grow > 0 } ?: CellFill.HORIZONTAL,
        anchor = CellAnchor(Alignment.START, Alignment.START),
        insets =
          child.margin.copy(
            top = child.margin.top + (panel.rowGap.takeIf { row > 0 } ?: 0),
            left = child.margin.left + (panel.columnGap.takeIf { column > 0 } ?: 0)
          ),
        style = child
      )
    }
  }

  private fun Edges.addBefore(
    isRow: Boolean,
    gap: Int
  ): Edges = copy(left = left + gap).takeIf { isRow } ?: copy(top = top + gap)
}
