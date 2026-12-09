package com.avi12.intellijsvelte.ui.widgets.collection

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.ui.EventName
import com.avi12.intellijsvelte.ui.WidgetContext
import com.avi12.intellijsvelte.ui.widgets.input.NO_SELECTION
import com.avi12.intellijsvelte.wire.Field
import javax.swing.ListSelectionModel

internal fun selectionModeOf(isMultiple: Boolean): Int =
  if (isMultiple) {
    ListSelectionModel.MULTIPLE_INTERVAL_SELECTION
  } else {
    ListSelectionModel.SINGLE_SELECTION
  }

internal fun JsonValue.intsOrEmpty(): List<Int> = itemsOrEmpty().mapNotNull { it.intOrNull() }

internal fun rowsPayload(
  lead: Int,
  indices: List<Int>
): JsonValue =
  jsonObject(
    Field.SELECTED_INDEX to lead.toJson(),
    Field.SELECTED_INDICES to JsonArray(indices.map { it.toJson() })
  )

/** Raises a list's or table's `select` once per change of the lead row or of the selected rows. */
internal class RowSelection(
  private val context: WidgetContext
) {
  private var reported = NO_SELECTION to emptyList<Int>()
  private var isApplying = false

  /** Makes a selection the app itself asked for, which is not news to report back to it. */
  fun applyQuietly(select: () -> Pair<Int, List<Int>>) {
    isApplying = true
    try {
      reported = select()
    } finally {
      isApplying = false
    }
  }

  fun report(
    lead: Int,
    indices: List<Int>
  ) {
    val current = lead to indices
    val isSilent = isApplying || current == reported
    if (isSilent) {
      return
    }
    reported = current
    context.emit(EventName.SELECT, rowsPayload(lead, indices))
  }
}
