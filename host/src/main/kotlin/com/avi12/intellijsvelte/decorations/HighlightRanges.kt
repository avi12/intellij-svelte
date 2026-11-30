package com.avi12.intellijsvelte.decorations

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireInt
import com.avi12.intellijsvelte.wire.Field
import kotlin.math.min

/** A range as the app names it: whole lines, both ends included and counted from 0, or offsets. */
internal sealed interface HighlightRange {
  data class Lines(
    val startLine: Int,
    val endLine: Int
  ) : HighlightRange

  data class Offsets(
    val start: Int,
    val end: Int
  ) : HighlightRange
}

/** A range as the editor marks it: offsets, and whether the mark covers its lines whole. */
internal data class TextSpan(
  val start: Int,
  val end: Int,
  val isWholeLines: Boolean
)

/** What a range is measured against: the length of a text and where its lines start and end. */
internal class TextShape(
  val length: Int,
  val lineCount: Int,
  val lineStart: (Int) -> Int,
  val lineEnd: (Int) -> Int
)

internal object HighlightRanges {
  fun parse(value: JsonValue): HighlightRange {
    val startLine = value.member(Field.START_LINE).intOrNull()
    val isByOffsets = startLine == null
    return if (isByOffsets) {
      HighlightRange.Offsets(value.requireInt(Field.START), value.requireInt(Field.END))
    } else {
      HighlightRange.Lines(startLine, value.requireInt(Field.END_LINE))
    }
  }

  /** The span of a range in a text, cut off at the end of the text; null for a range that starts past it. */
  fun resolve(
    range: HighlightRange,
    shape: TextShape
  ): TextSpan? =
    when (range) {
      is HighlightRange.Lines -> {
        val lastLine = shape.lineCount - 1
        val isInside = range.startLine in 0..min(range.endLine, lastLine)
        if (isInside) {
          TextSpan(shape.lineStart(range.startLine), shape.lineEnd(min(range.endLine, lastLine)), true)
        } else {
          null
        }
      }

      is HighlightRange.Offsets -> {
        val isInside = range.start in 0..min(range.end, shape.length)
        TextSpan(range.start, min(range.end, shape.length), false).takeIf { isInside }
      }
    }
}
