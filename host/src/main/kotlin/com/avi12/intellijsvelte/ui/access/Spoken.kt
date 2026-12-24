package com.avi12.intellijsvelte.ui.access

import com.avi12.intellijsvelte.ui.style.SpeakAs

private val BETWEEN_DIGITS = Regex("(?<=\\d)(?=\\d)")
private val WORD_GAP = Regex("\\s+")
private val PUNCTUATION = Regex("\\p{Punct}")

/** The words a screen reader gets for a text, as `speak-as` asks for them. */
internal object Spoken {
  fun of(
    text: String,
    ways: Set<SpeakAs>
  ): String {
    if (ways.isEmpty()) {
      return text
    }
    val isSpelled = SpeakAs.SPELL_OUT in ways
    if (isSpelled) {
      return wordsOf(text).map { spelled(it, ways) }.filter { it.isNotEmpty() }.joinToString(", ")
    }
    val said = wordsOf(text.replace(PUNCTUATION) { " ${markAs(it.value, ways)} " }.takeIf { isMarked(ways) } ?: text)
    val spoken = said.joinToString(" ")
    return spoken.takeUnless { SpeakAs.DIGITS in ways } ?: spoken.replace(BETWEEN_DIGITS, " ")
  }

  private fun wordsOf(text: String) = text.split(WORD_GAP).filter { it.isNotEmpty() }

  private fun spelled(
    word: String,
    ways: Set<SpeakAs>
  ) = word
    .map { markAs(it.toString(), ways) }
    .filter { it.isNotEmpty() }
    .joinToString(" ")

  private fun isMarked(ways: Set<SpeakAs>) = SpeakAs.LITERAL_PUNCTUATION in ways || SpeakAs.NO_PUNCTUATION in ways

  // A mark by Unicode's own name for it ("full stop", "left parenthesis"), or left out; a letter is itself
  private fun markAs(
    letter: String,
    ways: Set<SpeakAs>
  ): String =
    when {
      !PUNCTUATION.matches(letter) -> letter
      SpeakAs.NO_PUNCTUATION in ways -> ""
      SpeakAs.LITERAL_PUNCTUATION in ways -> Character.getName(letter.codePointAt(0)).lowercase()
      else -> letter
    }
}
