package com.avi12.intellijsvelte.ui.text.lines

import com.avi12.intellijsvelte.ui.style.text.LineRules
import com.avi12.intellijsvelte.ui.style.text.LineStrictness
import com.avi12.intellijsvelte.ui.style.text.WordBreak
import com.avi12.intellijsvelte.ui.text.letters.Letters
import java.text.BreakIterator
import java.util.BitSet
import java.util.Locale

/** A place a line may end: the next one starts at [at]. */
internal data class LineBreak(
  val at: Int,
  val isForced: Boolean = false,
  /** Whether the line that ends here shows a hyphen. */
  val isHyphen: Boolean = false
)

private const val SEPARATORS = ".,:;"

/** Finds the places a line of a text may end, by the rules of its style. */
internal class LineBreaks(
  private val letters: Letters,
  private val rules: LineRules,
  private val locale: Locale
) {
  private val text = letters.text
  private val clusters: BitSet by lazy { boundaries(BreakIterator.getCharacterInstance(locale)) }

  /** Whether a word longer than a line breaks where it must. */
  val isBreakingAnywhere = rules.isBreakingLongWords || rules.wordBreak == WordBreak.BREAK_WORD

  /** Every place, in order; the end of the text is the last one and forced. */
  fun find(): List<LineBreak> {
    val places = boundaries(BreakIterator.getLineInstance(locale))
    for (index in 1 until text.length) {
      places.set(index, isAllowed(index, places[index]))
    }
    val breaks = ArrayList<LineBreak>()
    for (iPlace in 1..text.length) {
      val isForced = iPlace == text.length || text[iPlace - 1] == '\n'
      val isHyphen = letters.hyphenPlaces[iPlace] && isHyphenAllowed(iPlace)
      val isUnseen = letters.breakPlaces[iPlace]
      val isWritten = isForced || isHyphen || isUnseen
      val isPlace = isWritten || places[iPlace]
      if (isPlace) {
        breaks.add(LineBreak(iPlace, isForced, isHyphen && !isForced))
      }
    }
    return breaks
  }

  /** The last place at or before [index] that does not cut a character in two. */
  fun clusterBefore(index: Int): Int = clusters.previousSetBit(index).coerceAtLeast(0)

  /** The first place after [index] that does not. */
  fun clusterAfter(index: Int): Int = clusters.nextSetBit(index + 1).takeIf { it >= 0 } ?: text.length

  private fun boundaries(iterator: BreakIterator): BitSet {
    iterator.setText(text)
    val places = BitSet()
    generateSequence(iterator.first()) { iterator.next().takeIf { it != BreakIterator.DONE } }.forEach(places::set)
    return places
  }

  private fun isAllowed(
    index: Int,
    isUsual: Boolean
  ): Boolean {
    val before = text[index - 1]
    val after = text[index]
    // The spaces before a break belong to the line that ends there
    val isInsideSpaces = after == ' ' && !(rules.space.collapse?.isBreaking == true && before == ' ')
    val isBeforeBlank = isInsideSpaces || after == '\n'
    if (isBeforeBlank) {
      return false
    }
    val isAnywhere = rules.strictness == LineStrictness.ANYWHERE
    if (isAnywhere) {
      return clusters[index]
    }
    return isWordBreak(index, isUsual) && isStarter(after, isIdeographPair(index))
  }

  // What `word-break` says of a place between two letters
  private fun isWordBreak(
    index: Int,
    isUsual: Boolean
  ): Boolean {
    val before = text[index - 1]
    val after = text[index]
    val isBetweenLetters = before.isLetterOrDigit() && after.isLetterOrDigit()
    // `example.com` is one word, which Java breaks after its dot
    val isInsideWord = before in SEPARATORS && after.isLetterOrDigit()
    return when {
      isBetweenLetters && rules.wordBreak == WordBreak.BREAK_ALL -> clusters[index]
      isBetweenLetters && rules.wordBreak == WordBreak.KEEP_ALL -> false
      isInsideWord -> false
      Characters.isSmallKana(after) && isBetweenLetters -> true
      Characters.isLooseStarter(after) && isIdeographPair(index) -> isUsual || rules.strictness == LineStrictness.LOOSE
      else -> isUsual
    }
  }

  private fun isStarter(
    after: Char,
    isEastAsian: Boolean
  ): Boolean {
    val isStrict = rules.strictness == LineStrictness.STRICT
    return !(isEastAsian && isStrict && Characters.isSmallKana(after))
  }

  private fun isIdeographPair(index: Int): Boolean = Characters.isIdeograph(text.codePointBefore(index))

  // `hyphenate-limit-chars`: how long the word is, and how much of it stands before and after the hyphen
  private fun isHyphenAllowed(index: Int): Boolean {
    val limits = rules.hyphenation
    val start = index - text.substring(0, index).takeLastWhile { it.isLetterOrDigit() }.length
    val end = index + text.substring(index).takeWhile { it.isLetterOrDigit() }.length
    val isLongEnough = end - start >= limits.leastWord
    return limits.isAllowed && isLongEnough && index - start >= limits.leastBefore && end - index >= limits.leastAfter
  }
}
