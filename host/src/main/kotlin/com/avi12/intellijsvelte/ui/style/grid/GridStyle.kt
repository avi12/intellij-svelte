package com.avi12.intellijsvelte.ui.style.grid

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.length.Length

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
  val areas: List<List<String>> = emptyList(),
  /** `fit-tolerance`: how much longer a lane may be and still be taken in turn; null is one em. */
  val tolerance: Length? = null,
  /** `fit-tolerance: infinite`: the lanes are filled in turn, however long they are. */
  val isFillingInTurn: Boolean = false,
  /** Whether the grid sets its own gap; a subgrid that does not has its parent's. */
  val hasColumnGap: Boolean = false,
  val hasRowGap: Boolean = false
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
        areas = list(StyleKey.GRID_AREAS).map { row -> row.split(' ').filter { it.isNotEmpty() } },
        tolerance = Length.of(json.member(StyleKey.FIT_TOLERANCE)),
        isFillingInTurn = json.member(StyleKey.FIT_TOLERANCE).stringOrNull() == "infinite",
        hasColumnGap = json.member(StyleKey.COLUMN_GAP) != JsonNull,
        hasRowGap = json.member(StyleKey.ROW_GAP) != JsonNull
      )
    }
  }
}
