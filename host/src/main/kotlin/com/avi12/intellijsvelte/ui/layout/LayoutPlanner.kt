package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.ui.style.Alignment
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
  val style: Style = Style(),
  val columnSpan: Int = 1,
  val rowSpan: Int = 1
) {
  /** `position: absolute`: the layout leaves it out, and places it in the panel by its offsets afterwards. */
  val isOutOfFlow: Boolean
    get() = style.placement.isOutOfFlow
}

/**
 * Turns a grid's CSS and its children's into cells ([GridPlanner]). In any other panel a cell only carries the child's
 * style, which its [Arrangement] reads.
 */
internal object LayoutPlanner {
  /** One cell per child, in the children's order; `order` and `position: absolute` decide which take part in a grid. */
  fun plan(
    panel: Style,
    children: List<Style>
  ): List<Cell> {
    val isPlaced = panel.display == Display.GRID
    if (!isPlaced) {
      return children.map(::unplaced)
    }
    val flowing =
      children.indices
        .filterNot {
          children[it].placement.isOutOfFlow
        }.sortedBy { children[it].placement.order }
    val byChild = flowing.zip(GridPlanner.cells(panel, flowing.map { children[it] })).toMap()
    return children.mapIndexed { index, child -> byChild[index] ?: unplaced(child) }
  }

  // The layout gives it its bounds itself
  private fun unplaced(child: Style) =
    Cell(0, 0, 0.0, 0.0, CellFill.NONE, CellAnchor(Alignment.START, Alignment.START), Edges(), child)
}
