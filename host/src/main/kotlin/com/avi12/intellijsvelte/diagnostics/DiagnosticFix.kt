package com.avi12.intellijsvelte.diagnostics

import com.avi12.intellijsvelte.documents.TextEdit
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field

/** The document an answer is about: its path, and the length of the text the provider was given. */
internal data class AskedDocument(
  val path: String,
  val textLength: Int
)

/** The edits a fix makes in another file, counted in that file's text when the fix runs. */
internal data class FileEdits(
  val path: String,
  val edits: List<TextEdit>
)

/** One edit of a fix and the file it is in. */
private data class PlacedEdit(
  val path: String,
  val edit: TextEdit
)

/** Where the caret goes after a fix, in the text it leaves; a selection when [end] is past [start]. */
internal data class FixSelection(
  val start: Int,
  val end: Int
)

/**
 * A way to repair a problem, or an intention: the replacements in the asked file (counted in the text the app was
 * asked about), those in [otherFiles], where the caret goes after, and the app's command to run once they are made.
 */
internal data class DiagnosticFix(
  val title: String,
  val edits: List<TextEdit>,
  val isFileWide: Boolean = false,
  val otherFiles: List<FileEdits> = emptyList(),
  val selection: FixSelection? = null,
  val commandId: String? = null
) {
  /** Whether the fix edits a file other than the asked one, which makes its undo global. */
  val isMultiFile: Boolean get() = otherFiles.isNotEmpty()

  companion object {
    private const val FILE_SCOPE = "file"

    /**
     * Reads a fix of the app's answer. One with a malformed edit, an edit of the asked file outside its text, or
     * nothing to do is none: the app's answer is never trusted to fit the document.
     */
    fun of(
      value: JsonValue,
      asked: AskedDocument
    ): DiagnosticFix? {
      val title = value.member(Field.TITLE).stringOrNull()?.takeIf { it.isNotEmpty() } ?: return null
      val byFile =
        value
          .member(Field.EDITS)
          .itemsOrEmpty()
          .map { placedEditOf(it, asked.path) ?: return null }
          .groupBy({ it.path }, { it.edit })
      val own = byFile[asked.path].orEmpty()
      val isOwnInside = own.all { it.end <= asked.textLength }
      val commandId = value.member(Field.COMMAND_ID).stringOrNull()?.takeIf { it.isNotEmpty() }
      val hasWork = byFile.isNotEmpty() || commandId != null
      val isUnfit = !isOwnInside || !hasWork
      if (isUnfit) {
        return null
      }
      return DiagnosticFix(
        title,
        own,
        value.member(Field.SCOPE).stringOrNull() == FILE_SCOPE,
        byFile.filterKeys { it != asked.path }.map { (path, edits) -> FileEdits(path, edits) },
        selectionOf(value.member(Field.SELECTION)),
        commandId
      )
    }

    private fun placedEditOf(
      value: JsonValue,
      askedPath: String
    ): PlacedEdit? {
      val start = value.member(Field.START).intOrNull() ?: return null
      val end = value.member(Field.END).intOrNull() ?: return null
      val text = value.member(Field.TEXT).stringOrNull() ?: return null
      val path = value.member(Field.PATH).stringOrNull()?.takeIf { it.isNotEmpty() } ?: askedPath
      val isOrdered = start in 0..end
      return PlacedEdit(path, TextEdit(start, end, normalized(text))).takeIf { isOrdered }
    }

    private fun selectionOf(value: JsonValue): FixSelection? {
      val start = value.member(Field.START).intOrNull()?.takeIf { it >= 0 } ?: return null
      val end = value.member(Field.END).intOrNull() ?: start
      return FixSelection(start, end).takeIf { end >= start }
    }

    /** The editor's documents hold `\n` alone. */
    private fun normalized(text: String) = text.replace("\r\n", "\n").replace('\r', '\n')
  }
}
