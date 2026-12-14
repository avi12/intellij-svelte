package com.avi12.intellijsvelte.editoractions

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.wire.Field

/** A stretch of a document, from [start] up to but not including [end]. */
internal data class Span(
  val start: Int,
  val end: Int
) {
  val length: Int get() = end - start

  fun contains(other: Span): Boolean = start <= other.start && other.end <= end
}

/** What one provider answered to `editorRanges`: the stretches Extend Selection grows through, and the statements. */
internal data class EditorRanges(
  val selection: List<Span>,
  val statements: List<Span>
) {
  companion object {
    val NONE = EditorRanges(emptyList(), emptyList())

    /** Reads the answer as a one-item list, the shape `ProviderAnswers` keeps; ranges outside the text are dropped. */
    fun parseAll(
      answer: JsonValue,
      textLength: Int
    ): List<EditorRanges> {
      fun spans(field: String) =
        answer.member(field).itemsOrEmpty().mapNotNull { value ->
          val start = value.member(Field.START).intOrNull() ?: return@mapNotNull null
          val end = value.member(Field.END).intOrNull() ?: return@mapNotNull null
          val isInside = start in 0..<end && end <= textLength
          Span(start, end).takeIf { isInside }
        }
      return listOf(EditorRanges(spans(Field.SELECTION), spans(Field.STATEMENTS)))
    }

    /** The selection stretches around the caret (or the current selection), smallest first, without repeats. */
    fun around(
      ranges: List<Span>,
      selected: Span
    ): List<Span> = ranges.filter { it.contains(selected) }.distinct().sortedBy { it.length }
  }
}

/** Lines from [first] to [last], both included. */
internal data class Lines(
  val first: Int,
  val last: Int
) {
  fun contains(other: Lines): Boolean = first <= other.first && other.last <= last
}

/** The statement at the caret and the one it swaps with on Move Statement Up/Down, as lines. */
internal data class StatementMove(
  val statement: Lines,
  val neighbour: Lines?
) {
  companion object {
    /**
     * The smallest statement on the caret's line, and its nearest sibling in the direction (within the smallest
     * statement around it, so a statement never leaves its block); null when no statement is on that line. A
     * statement with no sibling there has a null [neighbour]: it stays where it is.
     */
    fun of(
      statements: List<Lines>,
      caretLine: Int,
      isDown: Boolean
    ): StatementMove? {
      val statement =
        statements.filter { caretLine in it.first..it.last }.minByOrNull { it.last - it.first } ?: return null
      val parent =
        statements.filter { it != statement && it.contains(statement) }.minByOrNull { it.last - it.first }
      val siblings =
        statements.filter { candidate ->
          val isInParent = parent?.contains(candidate) != false && candidate != parent
          val isApart = candidate.first > statement.last || candidate.last < statement.first
          isInParent && isApart
        }
      val neighbour =
        if (isDown) {
          val first = siblings.filter { it.first > statement.last }.minOfOrNull { it.first }
          siblings.filter { it.first == first }.maxByOrNull { it.last }
        } else {
          val last = siblings.filter { it.last < statement.first }.maxOfOrNull { it.last }
          siblings.filter { it.last == last }.minByOrNull { it.first }
        }
      return StatementMove(statement, neighbour)
    }
  }
}
