package com.avi12.intellijsvelte.diagnostics

import com.avi12.intellijsvelte.documents.TextEdit

/**
 * The comments that silence an inspection, spelled as the IDE spells them: a marker with the inspection's name on the
 * line above a problem or at its end, or the file marker anywhere in the file. Several names are separated by commas.
 */
internal object Suppression {
  private const val LINE_MARKER = "noinspection"
  private const val FILE_MARKER = "noinspection-file"
  private const val NAMES = """\s+([\w.-]+(?:\s*,\s*[\w.-]+)*)"""
  private val lineComment = Regex(LINE_MARKER + NAMES)
  private val fileComment = Regex(FILE_MARKER + NAMES)

  fun isSuppressed(
    text: CharSequence,
    offset: Int,
    shortName: String
  ): Boolean {
    if (names(fileComment, text, shortName)) {
      return true
    }
    val start = lineStartOf(text, offset)
    val end = text.indexOf('\n', start).takeIf { it >= 0 } ?: text.length
    val isFirstLine = start == 0
    val above =
      if (isFirstLine) {
        0
      } else {
        lineStartOf(text, start - 1)
      }
    return names(lineComment, text.subSequence(above, end), shortName)
  }

  /** The insertion of a comment that silences [shortName] for the line of [offset], or for the whole file. */
  fun insertion(
    text: CharSequence,
    offset: Int,
    shortName: String,
    comment: Pair<String, String>,
    isWholeFile: Boolean
  ): TextEdit {
    val marker =
      if (isWholeFile) {
        FILE_MARKER
      } else {
        LINE_MARKER
      }
    val (prefix, suffix) = comment
    val written = "$prefix $marker $shortName $suffix".trimEnd()
    if (isWholeFile) {
      return TextEdit(0, 0, "$written\n")
    }
    val start = lineStartOf(text, offset)
    val indent = text.subSequence(start, text.length).takeWhile { it == ' ' || it == '\t' }
    return TextEdit(start, start, "$indent$written\n")
  }

  private fun names(
    pattern: Regex,
    text: CharSequence,
    shortName: String
  ): Boolean =
    pattern.findAll(text).any { match ->
      match.groupValues[1].split(',').any { it.trim() == shortName }
    }

  private fun lineStartOf(
    text: CharSequence,
    offset: Int
  ): Int = text.lastIndexOf('\n', offset.coerceIn(0, text.length) - 1) + 1
}
