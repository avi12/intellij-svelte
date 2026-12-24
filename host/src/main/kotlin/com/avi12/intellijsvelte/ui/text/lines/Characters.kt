package com.avi12.intellijsvelte.ui.text.lines

import java.lang.Character.UnicodeScript

/** What kind a character is of, as the rules of lines and of vertical text ask. */
internal object Characters {
  private const val SMALL_KANA = "ぁぃぅぇぉっゃゅょゎゕゖァィゥェォッャュョヮヵヶー"

  // Hyphens, marks that repeat a letter, leaders and centered punctuation
  private const val LOOSE_STARTERS = "‐–〜゠々〻ゝゞヽヾ…‥・：；‼⁇⁈⁉！？"
  private const val OPENING = "（［｛〈《「『【〔〖〘〝“‘([{«"
  private const val CLOSING = "）］｝〉》」』】〕〗〙〟”’)]}»"
  private const val STOPS = "、。，．,."
  private const val QUOTES = "\"'"
  private val spaced =
    setOf(UnicodeScript.HAN, UnicodeScript.HIRAGANA, UnicodeScript.KATAKANA, UnicodeScript.BOPOMOFO, UnicodeScript.YI)
  private val FULL_WIDTH = 0xFF00..0xFFEF
  private val EAST_ASIAN_MARKS = 0x3000..0x303F

  /** The kana a strict line never starts with. */
  fun isSmallKana(character: Char) = character in SMALL_KANA

  /** What only a loose line may start with. */
  fun isLooseStarter(character: Char) = character in LOOSE_STARTERS

  fun isOpening(character: Char) = character in OPENING || character in QUOTES

  fun isClosing(character: Char) = character in CLOSING || character in QUOTES

  /** Whether it is a comma or a full stop, which may hang past the end of a line. */
  fun isStop(character: Char) = character in STOPS

  /** Whether it is a letter of a script written without spaces, each in a square, that a gap sets apart from others. */
  fun isSpaced(codePoint: Int): Boolean = UnicodeScript.of(codePoint) in spaced

  /** Whether a line may break beside it: Korean too, which has spaces of its own. */
  fun isIdeograph(codePoint: Int): Boolean = isSpaced(codePoint) || UnicodeScript.of(codePoint) == UnicodeScript.HANGUL

  /** Whether it stands up in a vertical line. */
  fun isUpright(codePoint: Int): Boolean {
    val isWide = codePoint in FULL_WIDTH || codePoint in EAST_ASIAN_MARKS
    return isWide || isIdeograph(codePoint) || Character.isEmojiPresentation(codePoint)
  }
}

/** Full-width punctuation, half of whose square is empty: on its left when it opens, on its right when it closes. */
internal object WidePunctuation {
  private const val OPENING = "（［｛〈《「『【〔〖〘〝"
  private const val CLOSING = "）］｝〉》」』】〕〗〙〟、。，．"

  fun isOpening(character: Char) = character in OPENING

  fun isClosing(character: Char) = character in CLOSING

  fun isHalfEmpty(character: Char) = isOpening(character) || isClosing(character)
}
