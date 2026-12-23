package com.avi12.intellijsvelte.ui.layout.grid

import com.avi12.intellijsvelte.ui.layout.Arrangement
import com.avi12.intellijsvelte.ui.layout.LayoutItem
import com.avi12.intellijsvelte.ui.layout.Measures
import com.avi12.intellijsvelte.ui.layout.Room
import com.avi12.intellijsvelte.ui.style.Style
import java.awt.Dimension
import java.awt.Rectangle

/** `display: grid`: sizes the columns, asks each child how tall it is in its own, then sizes the rows. */
internal class GridArrangement(
  private val panel: Style,
  private val items: List<LayoutItem>,
  private val measures: Measures
) : Arrangement {
  private val tracks = GridTracks(panel, items, measures)

  override fun sizeAt(width: Int?): Dimension {
    val placed = tracks.place(Room(width))
    val columns = tracks.columns(placed, width)
    return Dimension(width ?: columns.extent, tracks.rows(placed, columns, null).extent)
  }

  override fun leastAt(width: Int?): Dimension {
    val placed = tracks.place(Room(width))
    val narrow = tracks.columns(placed, 0)
    val columns = width?.let { tracks.columns(placed, it) } ?: narrow
    return Dimension(narrow.extent, tracks.leastRows(placed, columns).extent)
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
