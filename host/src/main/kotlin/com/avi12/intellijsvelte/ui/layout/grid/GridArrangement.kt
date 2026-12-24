package com.avi12.intellijsvelte.ui.layout.grid

import com.avi12.intellijsvelte.ui.layout.Arrangement
import com.avi12.intellijsvelte.ui.layout.LayoutItem
import com.avi12.intellijsvelte.ui.layout.Measures
import com.avi12.intellijsvelte.ui.layout.Room
import com.avi12.intellijsvelte.ui.layout.gaps.Gaps
import com.avi12.intellijsvelte.ui.layout.gaps.GridGaps
import com.avi12.intellijsvelte.ui.layout.grid.subgrid.InheritedTracks
import com.avi12.intellijsvelte.ui.layout.grid.subgrid.inheritedTracks
import com.avi12.intellijsvelte.ui.style.Style
import java.awt.Dimension
import java.awt.Rectangle

/** `display: grid`: sizes the columns, asks each child how tall it is in its own, then sizes the rows. */
internal class GridArrangement(
  private val panel: Style,
  private val items: List<LayoutItem>,
  private val measures: Measures,
  inherited: InheritedTracks = InheritedTracks()
) : Arrangement {
  val tracks = GridTracks(panel, items, measures, inherited)

  override fun sizeAt(width: Int?): Dimension =
    measuring {
      val placed = tracks.place(Room(width))
      val columns = tracks.columns(placed, width)
      Dimension(width ?: columns.extent, tracks.rows(placed, columns, null).extent)
    }

  override fun leastAt(width: Int?): Dimension =
    measuring {
      val placed = tracks.place(Room(width))
      val narrow = tracks.columns(placed, 0)
      val columns = width?.let { tracks.columns(placed, it) } ?: narrow
      Dimension(narrow.extent, tracks.leastRows(placed, columns).extent)
    }

  // A question about another width leaves the subgrids on the tracks they are laid out on
  private fun measuring(measure: () -> Dimension): Dimension {
    val kept = items.map { it.component.inheritedTracks }
    return measure().also { items.forEachIndexed { index, item -> item.component.inheritedTracks = kept[index] } }
  }

  override fun arrange(
    content: Rectangle,
    isHeightKnown: Boolean
  ) {
    boundsIn(content.size).forEachIndexed { index, bounds ->
      bounds.translate(content.x, content.y)
      items[index].component.bounds = bounds
    }
  }

  override fun gapsIn(size: Dimension): Gaps {
    val placed = tracks.place(Room(size.width, size.height))
    val columns = tracks.columns(placed, size.width)
    return GridGaps(placed, columns, tracks.rows(placed, columns, size.height)).all()
  }

  override fun baselineAt(
    size: Dimension,
    isLast: Boolean
  ): Int? {
    val bounds = boundsIn(size)
    val inOrder = bounds.indices.sortedWith(compareBy({ bounds[it].y }, { bounds[it].x })).asSequence()
    val found =
      inOrder.mapNotNull { index ->
        val own = bounds[index]
        measures.baselineOf(items[index].component, own.width, own.height, isLast)?.let { own.y + it }
      }
    return found.lastOrNull().takeIf { isLast } ?: found.firstOrNull()
  }

  private fun boundsIn(size: Dimension): List<Rectangle> {
    val placed = tracks.place(Room(size.width, size.height))
    val columns = tracks.columns(placed, size.width)
    val cells = tracks.cells(placed, columns, tracks.rows(placed, columns, size.height))
    val shifts = baselineShifts(cells)
    return cells.mapIndexed { index, cell ->
      val across = cell.across()
      val down = cell.down(across.length, shifts[index])
      val mirrored = (size.width - across.start - across.length).takeIf { panel.box.isRightToLeft }
      Rectangle(mirrored ?: across.start, down.start, across.length, down.length)
    }
  }
}
