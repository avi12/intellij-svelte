package com.avi12.intellijsvelte.rename

import com.avi12.intellijsvelte.documents.TextEdit
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field

/** What the app says can be renamed at the caret. */
internal data class RenameTarget(
  val start: Int,
  val end: Int,
  val name: String
) {
  companion object {
    /** The answer to `prepareRename`; null when nothing can be renamed or the range is outside the text. */
    fun parse(
      answer: JsonValue,
      textLength: Int
    ): RenameTarget? {
      val start = answer.member(Field.START).intOrNull() ?: return null
      val end = answer.member(Field.END).intOrNull() ?: return null
      val name = answer.member(Field.NAME).stringOrNull()?.takeIf { it.isNotEmpty() } ?: return null
      val isInside = start in 0..end && end <= textLength
      return RenameTarget(start, end, name).takeIf { isInside }
    }
  }
}

/** One replacement of a rename; a null [path] is the file the rename was asked in. */
internal data class FileEdit(
  val path: String?,
  val edit: TextEdit
)

internal sealed interface RenameOutcome {
  data class Refused(
    val reason: String
  ) : RenameOutcome

  data class Edits(
    val edits: List<FileEdit>
  ) : RenameOutcome

  companion object {
    /** The answer to `renameEdits`. A malformed edit refuses the whole rename: half a rename breaks code. */
    fun parse(answer: JsonValue): RenameOutcome {
      val reason = answer.member(Field.ERROR).stringOrNull()
      reason?.let { return Refused(it) }
      val edits =
        answer.member(Field.EDITS).itemsOrEmpty().map { item ->
          fileEditOf(item) ?: return Refused("The plugin answered with a malformed edit")
        }
      return Edits(edits)
    }

    private fun fileEditOf(value: JsonValue): FileEdit? {
      val start = value.member(Field.START).intOrNull() ?: return null
      val end = value.member(Field.END).intOrNull() ?: return null
      val text = value.member(Field.TEXT).stringOrNull() ?: return null
      val isRange = start in 0..end
      val edit = TextEdit(start, end, text.replace("\r\n", "\n").replace('\r', '\n'))
      return FileEdit(value.member(Field.PATH).stringOrNull(), edit).takeIf { isRange }
    }
  }
}
