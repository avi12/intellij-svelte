package com.avi12.intellijsvelte.ui.layout.grid

import com.avi12.intellijsvelte.ui.layout.flex.AxisMargins
import com.avi12.intellijsvelte.ui.layout.grid.cells.PlacedGrid
import com.avi12.intellijsvelte.ui.style.TrimmedSide

/** The margins `margin-trim` takes off a child that is at the edges of its grid. */
internal class MarginTrim(
  private val sides: Set<TrimmedSide>
) {
  fun across(margins: AxisMargins) = margins.without(TrimmedSide.INLINE_START in sides, TrimmedSide.INLINE_END in sides)

  fun down(margins: AxisMargins) = margins.without(TrimmedSide.BLOCK_START in sides, TrimmedSide.BLOCK_END in sides)

  companion object {
    /** What is left to trim for the child at [index]: the sides that touch an edge. */
    fun of(
      asked: Set<TrimmedSide>,
      placed: PlacedGrid,
      index: Int
    ): MarginTrim {
      val column = placed.columns.spans[index]
      val row = placed.rows.spans[index]
      val touching =
        setOfNotNull(
          TrimmedSide.INLINE_START.takeIf { column.first == 0 },
          TrimmedSide.INLINE_END.takeIf { column.end == placed.columns.tracks.size },
          TrimmedSide.BLOCK_START.takeIf { row.first == 0 },
          TrimmedSide.BLOCK_END.takeIf { row.end == placed.rows.tracks.size }
        )
      return MarginTrim(asked intersect touching)
    }
  }
}
