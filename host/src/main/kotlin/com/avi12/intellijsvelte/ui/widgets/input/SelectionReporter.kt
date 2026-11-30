package com.avi12.intellijsvelte.ui.widgets.input

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.ui.WidgetContext
import com.avi12.intellijsvelte.wire.Field

internal const val NO_SELECTION = -1

internal fun selectedIndexPayload(index: Int): JsonValue = jsonObject(Field.SELECTED_INDEX to index.toJson())

internal fun clampIndex(
  index: Int,
  count: Int
): Int = index.coerceIn(NO_SELECTION, count - 1)

/** Raises a selection event once per change: Swing may announce the same selection several times. */
internal class SelectionReporter(
  private val context: WidgetContext,
  private val event: String
) {
  private var reportedIndex = NO_SELECTION

  private var isApplying = false

  /** Makes a selection the app itself asked for, which is not news to report back to it. */
  fun applyQuietly(select: () -> Int) {
    isApplying = true
    try {
      reportedIndex = select()
    } finally {
      isApplying = false
    }
  }

  fun report(index: Int) {
    val isSilent = isApplying || index == reportedIndex
    if (isSilent) {
      return
    }
    reportedIndex = index
    context.emit(event, selectedIndexPayload(index))
  }
}
