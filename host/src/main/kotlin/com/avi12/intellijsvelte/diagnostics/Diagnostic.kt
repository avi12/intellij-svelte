package com.avi12.intellijsvelte.diagnostics

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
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

/** How a problem is drawn beyond its severity, as `DiagnosticTag` spells it; the editor draws one, deprecated first. */
internal enum class DiagnosticTag(
  val wireName: String
) {
  DEPRECATED("deprecated"),
  UNUSED("unused")
}

/** Another place that explains a problem, a link in its tooltip. */
internal data class RelatedLocation(
  val path: String,
  val start: Int,
  val end: Int,
  val message: String
)

/** One problem the app found; a null [severity] is the level its inspection is set to. */
internal data class Diagnostic(
  val start: Int,
  val end: Int,
  val message: String,
  val severity: DiagnosticSeverity?,
  val fixes: List<DiagnosticFix>,
  val tag: DiagnosticTag? = null,
  val related: List<RelatedLocation> = emptyList()
) {
  companion object {
    /**
     * Reads the answer to `diagnose`. A problem with no message or a range outside the text is dropped, and so is
     * a fix or a related place that is malformed: the app's answer is never trusted to fit the document.
     */
    fun parseAll(
      answer: JsonValue,
      asked: AskedDocument
    ): List<Diagnostic> = answer.itemsOrEmpty().mapNotNull { parse(it, asked) }

    private fun parse(
      value: JsonValue,
      asked: AskedDocument
    ): Diagnostic? {
      val start = value.member(Field.START).intOrNull() ?: return null
      val end = value.member(Field.END).intOrNull() ?: return null
      val message = value.member(Field.MESSAGE).stringOrNull()?.takeIf { it.isNotEmpty() } ?: return null
      val isInside = start in 0..end && end <= asked.textLength
      if (!isInside) {
        return null
      }
      val severity = value.member(Field.SEVERITY).stringOrNull()
      val tags = value.member(Field.TAGS).stringsOrEmpty()
      return Diagnostic(
        start,
        end,
        message,
        DiagnosticSeverity.entries.firstOrNull { it.wireName == severity },
        value.member(Field.FIXES).itemsOrEmpty().mapNotNull { DiagnosticFix.of(it, asked) },
        DiagnosticTag.entries.firstOrNull { it.wireName in tags },
        value.member(Field.RELATED).itemsOrEmpty().mapNotNull { relatedOf(it, asked) }
      )
    }

    private fun relatedOf(
      value: JsonValue,
      asked: AskedDocument
    ): RelatedLocation? {
      val start = value.member(Field.START).intOrNull() ?: return null
      val end = value.member(Field.END).intOrNull() ?: return null
      val message = value.member(Field.MESSAGE).stringOrNull()?.takeIf { it.isNotEmpty() } ?: return null
      val path = value.member(Field.PATH).stringOrNull()?.takeIf { it.isNotEmpty() } ?: asked.path
      val isOwnFile = path == asked.path
      val isInside = start in 0..end && (!isOwnFile || end <= asked.textLength)
      return RelatedLocation(path, start, end, message).takeIf { isInside }
    }
  }
}
