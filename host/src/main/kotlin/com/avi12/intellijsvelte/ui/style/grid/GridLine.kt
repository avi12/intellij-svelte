package com.avi12.intellijsvelte.ui.style.grid

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.StyleKey

private const val SPAN = "span"

/** One side of where a grid child sits: `auto`, `2`, `main`, `2 main`, `span 2` or `span main`. */
internal data class GridLine(
  val number: Int? = null,
  val name: String? = null,
  val isSpan: Boolean = false
) {
  val isAutomatic: Boolean
    get() = number == null && name == null

  companion object {
    fun read(text: String?): GridLine {
      val words = text.orEmpty().split(' ').filter { it.isNotEmpty() }
      val rest = words - SPAN
      return GridLine(
        number = rest.firstNotNullOfOrNull { it.toIntOrNull() },
        name = rest.firstOrNull { it.toIntOrNull() == null && it != "auto" },
        isSpan = SPAN in words
      )
    }
  }
}

/** The two lines a grid child sits between on one axis. */
internal data class GridLines(
  val start: GridLine = GridLine(),
  val end: GridLine = GridLine()
)

/** The lines a grid child asks for on both axes. */
internal data class GridSpotStyle(
  val columns: GridLines = GridLines(),
  val rows: GridLines = GridLines()
) {
  companion object {
    fun parse(json: JsonValue): GridSpotStyle {
      fun line(key: String) = GridLine.read(json.member(key).stringOrNull())
      return GridSpotStyle(
        columns = GridLines(line(StyleKey.GRID_COLUMN_START), line(StyleKey.GRID_COLUMN_END)),
        rows = GridLines(line(StyleKey.GRID_ROW_START), line(StyleKey.GRID_ROW_END))
      )
    }
  }
}
