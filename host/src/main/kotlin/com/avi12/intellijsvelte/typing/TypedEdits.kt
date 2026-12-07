package com.avi12.intellijsvelte.typing

import com.avi12.intellijsvelte.documents.TextEdit
import com.avi12.intellijsvelte.documents.TextEdits
import com.avi12.intellijsvelte.documents.editOf
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.wire.Field

internal object TypedEdits {
  /**
   * The edits of an `onTyped` answer in the order to apply them, or none when the document is no longer the one
   * that was sent or the edits do not fit it: what the user typed since is never overwritten.
   */
  fun applicable(
    answer: JsonValue,
    askedVersion: Long,
    currentVersion: Long,
    textLength: Int
  ): List<TextEdit> {
    val isStale = askedVersion != currentVersion
    if (isStale) {
      return emptyList()
    }
    return runCatching {
      TextEdits.backToFront(answer.member(Field.EDITS).itemsOrEmpty().map(::editOf), textLength)
    }.getOrDefault(emptyList())
  }
}
