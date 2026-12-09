package com.avi12.intellijsvelte.documents

/** One replacement: the range it replaces, in offsets of the text before any edit, and what goes there. */
internal data class TextEdit(
  val start: Int,
  val end: Int,
  val text: String
)

internal object TextEdits {
  /**
   * The edits in the order to apply them one by one: from the end of the text to its start, so applying one never
   * moves the range of another. Insertions at one offset end up in the order they were given.
   *
   * @throws IllegalArgumentException for a range outside the text, or two ranges that overlap.
   */
  fun backToFront(
    edits: List<TextEdit>,
    textLength: Int
  ): List<TextEdit> {
    val ordered = edits.sortedWith(compareBy<TextEdit> { it.start }.thenBy { it.end })
    for (edit in ordered) {
      val isInside = edit.start in 0..edit.end && edit.end <= textLength
      require(isInside) { "The edit ${edit.start}..${edit.end} is outside the text, which is $textLength long" }
    }
    for ((former, latter) in ordered.zipWithNext()) {
      val isApart = latter.start >= former.end
      require(isApart) {
        "The edits ${former.start}..${former.end} and ${latter.start}..${latter.end} overlap"
      }
    }
    return ordered.asReversed()
  }

  /** The text with the edits made, or null when they do not fit it. */
  fun applied(
    text: String,
    edits: List<TextEdit>
  ): String? {
    val ordered = runCatching { backToFront(edits, text.length) }.getOrNull() ?: return null
    val changed = StringBuilder(text)
    ordered.forEach { changed.replace(it.start, it.end, it.text) }
    return changed.toString()
  }
}
