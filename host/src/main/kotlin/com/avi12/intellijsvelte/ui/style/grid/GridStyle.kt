package com.avi12.intellijsvelte.ui.style.grid

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.ui.style.StyleKey

/** What a panel with `display: grid` says of its tracks, and how children nothing places fill them. */
internal data class GridStyle(
  val columns: TrackList = TrackList(),
  val rows: TrackList = TrackList(),
  val addedColumns: List<Track> = listOf(Track()),
  val addedRows: List<Track> = listOf(Track()),
  /** `grid-auto-flow: column`: fills one column after another. */
  val isColumnFlow: Boolean = false,
  val isDense: Boolean = false,
  /** `grid-template-areas`: the names of the cells, row by row. */
  val areas: List<List<String>> = emptyList()
) {
  companion object {
    fun parse(json: JsonValue): GridStyle {
      fun list(key: String) = json.member(key).stringsOrEmpty()

      fun added(key: String) = list(key).mapNotNull(Track::read).ifEmpty { listOf(Track()) }
      val flow = json.member(StyleKey.GRID_AUTO_FLOW).stringOrNull().orEmpty()
      return GridStyle(
        columns = TrackList.read(list(StyleKey.GRID_COLUMNS)),
        rows = TrackList.read(list(StyleKey.GRID_ROWS)),
        addedColumns = added(StyleKey.GRID_AUTO_COLUMNS),
        addedRows = added(StyleKey.GRID_AUTO_ROWS),
        isColumnFlow = flow.startsWith("column"),
        isDense = flow.endsWith("dense"),
        areas = list(StyleKey.GRID_AREAS).map { row -> row.split(' ').filter { it.isNotEmpty() } }
      )
    }
  }
}
