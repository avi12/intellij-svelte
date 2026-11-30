package com.avi12.intellijsvelte.diagnostics

import com.avi12.intellijsvelte.documents.TextEdit
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field

/** How serious a problem is, as `DiagnosticSeverity` of `src/protocol/areas/diagnostics.ts` spells it. */
internal enum class DiagnosticSeverity(
  val wireName: String
) {
  ERROR("error"),
  WARNING("warning"),
  WEAK_WARNING("weakWarning"),
  INFORMATION("information")
}

/** A way to repair a problem: the replacements, counted in the text the app was asked about. */
internal data class DiagnosticFix(
  val title: String,
  val edits: List<TextEdit>,
  val isFileWide: Boolean = false
)

/** One problem the app found; a null [severity] is the level its inspection is set to. */
internal data class Diagnostic(
  val start: Int,
  val end: Int,
  val message: String,
  val severity: DiagnosticSeverity?,
  val fixes: List<DiagnosticFix>
) {
  companion object {
    private const val FILE_SCOPE = "file"

    /**
     * Reads the answer to `diagnose`. A problem with no message or a range outside the text is dropped, and so is
     * a fix whose edits are malformed: the app's answer is never trusted to fit the document.
     */
    fun parseAll(
      answer: JsonValue,
      textLength: Int
    ): List<Diagnostic> = answer.itemsOrEmpty().mapNotNull { parse(it, textLength) }

    private fun parse(
      value: JsonValue,
      textLength: Int
    ): Diagnostic? {
      val start = value.member(Field.START).intOrNull() ?: return null
      val end = value.member(Field.END).intOrNull() ?: return null
      val message = value.member(Field.MESSAGE).stringOrNull()?.takeIf { it.isNotEmpty() } ?: return null
      val isInside = start in 0..end && end <= textLength
      if (!isInside) {
        return null
      }
      val severity = value.member(Field.SEVERITY).stringOrNull()
      return Diagnostic(
        start,
        end,
        message,
        DiagnosticSeverity.entries.firstOrNull { it.wireName == severity },
        value.member(Field.FIXES).itemsOrEmpty().mapNotNull { fixOf(it, textLength) }
      )
    }

    private fun fixOf(
      value: JsonValue,
      textLength: Int
    ): DiagnosticFix? {
      val title = value.member(Field.TITLE).stringOrNull()?.takeIf { it.isNotEmpty() } ?: return null
      val edits = value.member(Field.EDITS).itemsOrEmpty().map { editOf(it, textLength) ?: return null }
      val isFileWide = value.member(Field.SCOPE).stringOrNull() == FILE_SCOPE
      return DiagnosticFix(title, edits, isFileWide).takeIf { edits.isNotEmpty() }
    }

    private fun editOf(
      value: JsonValue,
      textLength: Int
    ): TextEdit? {
      val start = value.member(Field.START).intOrNull() ?: return null
      val end = value.member(Field.END).intOrNull() ?: return null
      val text = value.member(Field.TEXT).stringOrNull() ?: return null
      val isInside = start in 0..end && end <= textLength
      return TextEdit(start, end, text.replace("\r\n", "\n").replace('\r', '\n')).takeIf { isInside }
    }
  }
}
