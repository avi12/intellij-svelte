package com.avi12.intellijsvelte.spelling

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.wire.Field

/**
 * Where one provider lets the spellchecker look in a document: inside [check] (the whole text when null), never
 * inside [ignore]. Each range is `start until end`.
 */
internal data class SpellingRanges(
  val check: List<IntRange>?,
  val ignore: List<IntRange>
) {
  companion object {
    /** Reads the answer to `spellingRanges`; a range that is empty or outside the text is dropped. */
    fun parseAll(
      answer: JsonValue,
      textLength: Int
    ): List<SpellingRanges> {
      val check = answer.member(Field.CHECK).takeIf { it is JsonArray }?.let { ranges(it, textLength) }
      return listOf(SpellingRanges(check, ranges(answer.member(Field.IGNORE), textLength)))
    }

    private fun ranges(
      value: JsonValue,
      textLength: Int
    ): List<IntRange> =
      value.itemsOrEmpty().mapNotNull {
        val start = it.member(Field.START).intOrNull() ?: return@mapNotNull null
        val end = it.member(Field.END).intOrNull() ?: return@mapNotNull null
        val isInside = start in 0..<end && end <= textLength
        (start until end).takeIf { isInside }
      }

    /**
     * The stretches of `elementStart until elementEnd` to check, in document offsets and in order: what any provider
     * checks (everything, when one of them names no `check`) minus what any of them ignores. No answer checks nothing.
     */
    fun toCheck(
      answers: List<SpellingRanges>,
      elementStart: Int,
      elementEnd: Int
    ): List<IntRange> {
      if (answers.isEmpty()) {
        return emptyList()
      }
      val element = elementStart until elementEnd
      val isAllChecked = answers.any { it.check == null }
      val checked =
        if (isAllChecked) {
          listOf(element)
        } else {
          answers.flatMap { it.check.orEmpty() }
        }
      val ignored = answers.flatMap { it.ignore }
      return merge(checked.mapNotNull { it.clip(element) }).flatMap { it.minus(ignored) }
    }

    private fun IntRange.clip(bounds: IntRange): IntRange? =
      (maxOf(first, bounds.first)..minOf(last, bounds.last)).takeUnless { it.isEmpty() }

    private fun merge(ranges: List<IntRange>): List<IntRange> {
      val merged = mutableListOf<IntRange>()
      for (range in ranges.sortedBy { it.first }) {
        val previous = merged.lastOrNull()
        val isTouching = previous != null && range.first <= previous.last + 1
        val isJoined = previous != null && isTouching
        if (isJoined) {
          merged[merged.lastIndex] = previous.first..maxOf(previous.last, range.last)
        } else {
          merged += range
        }
      }
      return merged
    }

    private fun IntRange.minus(holes: List<IntRange>): List<IntRange> {
      var pieces = listOf(this)
      for (hole in holes) {
        pieces =
          pieces.flatMap { piece ->
            val isApart = hole.first > piece.last || hole.last < piece.first
            if (isApart) {
              listOf(piece)
            } else {
              listOf(piece.first..(hole.first - 1), (hole.last + 1)..piece.last).filterNot { it.isEmpty() }
            }
          }
      }
      return pieces
    }
  }
}
