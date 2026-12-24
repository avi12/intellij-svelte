package com.avi12.intellijsvelte.ui.layout.lanes

import com.avi12.intellijsvelte.ui.layout.Arrangement
import com.avi12.intellijsvelte.ui.layout.LayoutItem
import com.avi12.intellijsvelte.ui.layout.Measures
import com.avi12.intellijsvelte.ui.layout.columnGapIn
import com.avi12.intellijsvelte.ui.layout.flex.Distribution
import com.avi12.intellijsvelte.ui.layout.flex.FlowAxis
import com.avi12.intellijsvelte.ui.layout.flex.packingOf
import com.avi12.intellijsvelte.ui.layout.gaps.Gaps
import com.avi12.intellijsvelte.ui.layout.grid.cells.AxisRange
import com.avi12.intellijsvelte.ui.layout.grid.cells.LineResolver
import com.avi12.intellijsvelte.ui.layout.grid.cells.NamedAreas
import com.avi12.intellijsvelte.ui.layout.grid.cells.TrackSpan
import com.avi12.intellijsvelte.ui.layout.grid.tracks.AxisRoom
import com.avi12.intellijsvelte.ui.layout.grid.tracks.AxisTracks
import com.avi12.intellijsvelte.ui.layout.grid.tracks.ExplicitAxis
import com.avi12.intellijsvelte.ui.layout.grid.tracks.TrackSizer
import com.avi12.intellijsvelte.ui.layout.rowGapIn
import com.avi12.intellijsvelte.ui.layout.scaled
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.length.LengthBasis
import com.intellij.ui.scale.JBUIScale
import java.awt.Dimension
import java.awt.Rectangle

private const val DEFAULT_FONT_SIZE = 13

/** The lanes with a size, and every child on them. */
private class FilledLanes(
  val lanes: AxisTracks,
  val places: List<LanePlace>
) {
  val length: Int
    get() = places.maxOfOrNull { it.end } ?: 0
}

/**
 * `display: grid-lanes`: the lanes are the columns of a grid, or its rows when only those are given, and the children
 * fill them one after another without lining up across them.
 */
internal class LanesArrangement(
  private val panel: Style,
  private val items: List<LayoutItem>,
  measures: Measures
) : Arrangement {
  private val grid = panel.grid
  private val isInColumns = !grid.columns.isEmpty || grid.rows.isEmpty
  private val boxes = LaneBoxes(items, measures, isInColumns)

  private fun fill(
    width: Int?,
    height: Int?
  ): FilledLanes {
    val pixel = JBUIScale.scale(1f).toDouble()
    val whole = (width.takeIf { isInColumns } ?: height.takeIf { !isInColumns })?.toDouble()
    val (columnGap, rowGap) = panel.columnGapIn(width) to panel.rowGapIn(height)
    val room = AxisRoom((columnGap.takeIf { isInColumns } ?: rowGap).toDouble(), whole, pixel)
    val axis = axisIn(room)
    val ranges = rangesOn(axis)
    val count = maxOf(axis.count, ranges.maxOfOrNull { it.span?.end ?: it.count } ?: 1, 1)
    val lanes = lanesOf(axis, count, ranges, room)
    val tolerance =
      grid.tolerance?.on(LengthBasis(whole, pixel)) ?: scaled(panel.fontSize ?: DEFAULT_FONT_SIZE).toDouble()
    val rules =
      LaneRules(
        laneCount = count,
        gap = rowGap.takeIf { isInColumns } ?: columnGap,
        tolerance = Double.POSITIVE_INFINITY.takeIf { grid.isFillingInTurn } ?: tolerance,
        isDense = grid.isDense,
        widthOf = lanes::length
      )
    val asked = items.indices.map { index -> LaneItem(ranges[index]) { boxes.lengthOf(index, lanes.length(it)) } }
    return FilledLanes(lanes, LaneFlow(rules).place(asked))
  }

  private fun axisIn(room: AxisRoom): ExplicitAxis {
    val areas = NamedAreas(grid.areas)
    return when {
      isInColumns -> ExplicitAxis.of(grid.columns, grid.addedColumns, areas.columns, room)
      else -> ExplicitAxis.of(grid.rows, grid.addedRows, areas.rows, room)
    }
  }

  private fun rangesOn(axis: ExplicitAxis): List<AxisRange> {
    val resolver = LineResolver(axis)
    return items.map { item ->
      val spot = item.style.placement.gridSpot
      val range = resolver.rangeOf(spot.columns.takeIf { isInColumns } ?: spot.rows)
      // A line before the first lane is the first lane's
      range.span?.let { AxisRange(TrackSpan(it.first.coerceAtLeast(0), it.count), it.count) } ?: range
    }
  }

  // A child that may go anywhere asks the same of every lane, for the lanes have a size before it is placed
  private fun lanesOf(
    axis: ExplicitAxis,
    count: Int,
    ranges: List<AxisRange>,
    room: AxisRoom
  ): AxisTracks {
    val asks =
      ranges.flatMapIndexed { index, range ->
        val anywhere = List((count - range.count + 1).coerceAtLeast(1)) { TrackSpan(it, range.count) }
        (range.span?.let(::listOf) ?: anywhere).map { boxes.ask(index, it) }
      }
    val align = panel.alignment.justifyContent.takeIf { isInColumns } ?: panel.alignment.alignContent
    val packing = packingOf(align, FlowAxis(isInline = isInColumns), Distribution.STRETCH)
    val isStretched = packing.distribution == Distribution.STRETCH
    val sizes = TrackSizer(List(count, axis::track), room).sizes(asks, isStretched)
    return AxisTracks.laidOut(sizes, room, packing = packing)
  }

  override fun sizeAt(width: Int?): Dimension {
    val filled = fill(width, null)
    return Dimension(width ?: filled.lanes.extent, filled.length).takeIf { isInColumns }
      ?: Dimension(filled.length, filled.lanes.extent)
  }

  override fun leastAt(width: Int?): Dimension {
    if (!isInColumns) {
      return sizeAt(width)
    }
    val narrow = fill(0, null).lanes.extent
    return Dimension(narrow, fill(width ?: narrow, null).length)
  }

  override fun arrange(
    content: Rectangle,
    isHeightKnown: Boolean
  ) {
    val filled = fill(content.width, content.height)
    filled.places.forEachIndexed { index, place ->
      boxes.place(index, filled.lanes.stretch(place.lanes), place, content, panel.box.isRightToLeft)
    }
  }

  override fun gapsIn(size: Dimension): Gaps {
    val filled = fill(size.width, size.height)
    val distance = panel.rowGapIn(size.height).takeIf { isInColumns } ?: panel.columnGapIn(size.width)
    return LaneGaps(filled.lanes, filled.places, distance, isInColumns).all()
  }
}
