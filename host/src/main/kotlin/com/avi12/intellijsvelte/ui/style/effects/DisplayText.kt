package com.avi12.intellijsvelte.ui.style.effects

import java.text.Normalizer
import java.util.Locale

// Tags and entities of Swing's HTML text, which a transform leaves alone
private val MARKUP = Regex("<[^>]*>|&#?\\w+;")
private const val HTML_PREFIX = "<html>"
private const val GREEK = "el"
private const val DUTCH = "nl"
private const val DIALYTIKA = '\u0308'
private val COMBINING = '\u0300'..'\u036F'

/** The text a component shows for the one the app wrote: `text-transform`, and `word-spacing` as filler spaces. */
internal object DisplayText {
  fun isHtml(text: String): Boolean = text.startsWith(HTML_PREFIX, ignoreCase = true)

  /** [filler] is what each space gets after it, empty for no word spacing; [locale] is the language of the text. */
  fun show(
    text: String,
    transform: TextTransform,
    filler: String,
    forms: LetterForms = LetterForms(),
    locale: Locale = Locale.ROOT
  ): String {
    fun shown(part: String) = spaced(LetterShapes.apply(transformed(part, transform, locale), forms), filler)

    if (!isHtml(text)) {
      return shown(text)
    }
    val result = StringBuilder()
    var end = 0
    for (match in MARKUP.findAll(text)) {
      result.append(shown(text.substring(end, match.range.first)))
      result.append(match.value)
      end = match.range.last + 1
    }
    return result.append(shown(text.substring(end))).toString()
  }

  private fun transformed(
    text: String,
    transform: TextTransform,
    locale: Locale
  ): String =
    when (transform) {
      TextTransform.NONE -> text
      TextTransform.UPPERCASE -> uppercase(text, locale)
      TextTransform.LOWERCASE -> text.lowercase(locale)
      TextTransform.CAPITALIZE -> capitalized(text, locale)
    }

  // Greek capitals have no accents, and keep only the two dots that part vowels
  private fun uppercase(
    text: String,
    locale: Locale
  ): String {
    val isPlain = locale.language != GREEK
    if (isPlain) {
      return text.uppercase(locale)
    }
    val bare = Normalizer.normalize(text, Normalizer.Form.NFD).filter { it !in COMBINING || it == DIALYTIKA }
    return Normalizer.normalize(bare.uppercase(locale), Normalizer.Form.NFC)
  }

  private fun capitalized(
    text: String,
    locale: Locale
  ): String {
    val result = StringBuilder(text)
    var isWordStart = true
    for (index in result.indices) {
      val character = result[index]
      val shouldRaise = isWordStart && character.isLetter()
      if (shouldRaise) {
        result.setCharAt(index, titled(character, locale))
        val isDutchPair = locale.language == DUTCH && result.startsWith("Ij", index)
        if (isDutchPair) {
          result.setCharAt(index + 1, 'J')
        }
      }
      val isSeparator = character.isWhitespace() || character == '-'
      // Punctuation before a word's first letter, as in "(one", leaves the word still to start
      isWordStart = isSeparator || (isWordStart && !character.isLetterOrDigit())
    }
    return result.toString()
  }

  // Turkish has an I with a dot and one without
  private fun titled(
    character: Char,
    locale: Locale
  ): Char = "i".uppercase(locale).first().takeIf { character == 'i' } ?: character.titlecaseChar()

  private fun spaced(
    text: String,
    filler: String
  ): String = text.takeIf { filler.isEmpty() } ?: text.replace(" ", " $filler")
}
