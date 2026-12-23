package com.avi12.intellijsvelte.ui.layout.grid.subgrid

import com.avi12.intellijsvelte.ui.layout.FlexLayout
import com.avi12.intellijsvelte.ui.layout.LayoutItem
import com.avi12.intellijsvelte.ui.layout.Measures
import com.avi12.intellijsvelte.ui.layout.Room
import com.avi12.intellijsvelte.ui.layout.columnGapIn
import com.avi12.intellijsvelte.ui.layout.flex.AxisMargins
import com.avi12.intellijsvelte.ui.layout.grid.GridArrangement
import com.avi12.intellijsvelte.ui.layout.grid.GridTracks
import com.avi12.intellijsvelte.ui.layout.grid.cells.PlacedAxis
import com.avi12.intellijsvelte.ui.layout.grid.cells.PlacedGrid
import com.avi12.intellijsvelte.ui.layout.grid.cells.TrackSpan
import com.avi12.intellijsvelte.ui.layout.grid.tracks.AxisTracks
import com.avi12.intellijsvelte.ui.layout.grid.tracks.TrackItem
import com.avi12.intellijsvelte.ui.layout.rowGapIn
import com.avi12.intellijsvelte.ui.style.Display
import java.awt.Container

/**
 * A child of a grid that is a grid on its parent's tracks. What is in it sizes those tracks, and once they have a size
 * it is laid out on them.
 */
internal class Subgrid private constructor(
  private val container: Container,
  private val layout: FlexLayout,
  private val measures: Measures
) {
  private val style = layout.panel

  /** Whether it is on the parent's columns, or on its rows. */
  fun isOn(isColumns: Boolean): Boolean = (style.grid.columns.takeIf { isColumns } ?: style.grid.rows).isSubgrid

  /** Tells it which of the [placed] tracks it is on; they have no size yet. */
  fun settle(
    placed: PlacedGrid,
    index: Int
  ) {
    container.inheritedTracks =
      InheritedTracks(
        columns = placed.columns.takeIf { isOn(true) }?.inheritedBy(index),
        rows = placed.rows.takeIf { isOn(false) }?.inheritedBy(index)
      )
  }

  private fun PlacedAxis.inheritedBy(index: Int): InheritedAxis {
    val span = spans[index]
    val inside = lines.mapValues { (_, at) -> at.filter { it in span.first..span.end }.map { it - span.first } }
    return InheritedAxis(span.count, inside.filterValues { it.isNotEmpty() })
  }

  /** Hands down where the tracks are, [span] of them, the child's margins being [margins]. */
  fun adopt(
    tracks: AxisTracks,
    span: TrackSpan,
    margins: AxisMargins,
    isColumns: Boolean
  ) {
    val inset = container.insets
    val before = margins.before + (inset.left.takeIf { isColumns } ?: inset.top)
    val after = margins.after + (inset.right.takeIf { isColumns } ?: inset.bottom)
    val inherited = container.inheritedTracks ?: return
    val own = tracks.of(span, before, after, extraGap(tracks, span, isColumns))
    container.inheritedTracks =
      when {
        isColumns -> inherited.copy(columns = inherited.columns?.let { InheritedAxis(it.count, it.names, own) })
        else -> inherited.copy(rows = inherited.rows?.let { InheritedAxis(it.count, it.names, own) })
      }
  }

  // A gap of its own is centred on the parent's
  private fun extraGap(
    tracks: AxisTracks,
    span: TrackSpan,
    isColumns: Boolean
  ): Int {
    val own = ownGap(isColumns) ?: return 0
    val shared = tracks.starts.getOrNull(span.first + 1)?.let { it - tracks.ends[span.first] } ?: return 0
    return own - shared
  }

  private fun ownGap(isColumns: Boolean): Int? =
    when {
      isColumns -> style.columnGapIn(null).takeIf { style.grid.hasColumnGap }
      else -> style.rowGapIn(null).takeIf { style.grid.hasRowGap }
    }

  /** What is in it asks of the parent's tracks, [span] being the ones it is on and [margins] its own. */
  fun columnAsks(
    span: TrackSpan,
    margins: AxisMargins
  ): List<TrackItem> {
    val tracks = tracks() ?: return emptyList()
    val placed = tracks.place(NO_ROOM)
    val inset = container.insets
    return shifted(tracks.columnAsks(placed), span, margins.before + inset.left, margins.after + inset.right)
  }

  fun rowAsks(
    span: TrackSpan,
    margins: AxisMargins,
    width: Int
  ): List<TrackItem> {
    val tracks = tracks() ?: return emptyList()
    val placed = tracks.place(NO_ROOM)
    val inset = container.insets
    val columns = tracks.columns(placed, (width - inset.left - inset.right).coerceAtLeast(0))
    return shifted(tracks.rowAsks(placed, columns), span, margins.before + inset.top, margins.after + inset.bottom)
  }

  private fun tracks(): GridTracks? = (layout.arrangementOf(container, measures) as? GridArrangement)?.tracks

  // What stands at an edge of the subgrid also takes the subgrid's own margin, border and padding there
  private fun shifted(
    asks: List<TrackItem>,
    span: TrackSpan,
    before: Int,
    after: Int
  ): List<TrackItem> =
    asks.map { ask ->
      val isFirst = ask.tracks.first == 0
      val isLast = ask.tracks.end >= span.count
      val more = (before.takeIf { isFirst } ?: 0) + (after.takeIf { isLast } ?: 0)
      TrackItem(
        TrackSpan(span.first + ask.tracks.first, ask.tracks.count.coerceAtMost(span.count)),
        ask.smallest + more,
        ask.least + more,
        ask.most + more
      )
    }

  companion object {
    private val NO_ROOM = Room()

    fun of(
      item: LayoutItem,
      measures: Measures
    ): Subgrid? {
      val container = item.component as? Container
      val layout = container?.layout as? FlexLayout ?: return null
      val grid = layout.panel.grid.takeIf { layout.panel.display == Display.GRID } ?: return null
      val isSubgrid = grid.columns.isSubgrid || grid.rows.isSubgrid
      return Subgrid(container, layout, measures).takeIf { isSubgrid }
    }
  }
}
