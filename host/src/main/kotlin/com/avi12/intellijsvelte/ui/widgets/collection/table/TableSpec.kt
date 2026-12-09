package com.avi12.intellijsvelte.ui.widgets.collection.table

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.wire.Field

/** One column of the `columns` attribute of a table; no width means the table shares the room. */
internal data class TableColumn(
  val title: String,
  val width: Int?
)

/** Reads the attributes of a table. */
internal object TableSpec {
  fun columns(value: JsonValue): List<TableColumn> =
    value.itemsOrEmpty().map {
      TableColumn(it.member(Field.TITLE).stringOrNull().orEmpty(), it.member(Field.WIDTH).intOrNull())
    }

  /** The text of every cell the app drew no cell for: one list of texts per row. */
  fun values(value: JsonValue): List<List<String>> = value.itemsOrEmpty().map { it.stringsOrEmpty() }
}
