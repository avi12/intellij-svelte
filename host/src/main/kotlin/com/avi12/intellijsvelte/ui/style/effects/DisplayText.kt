package com.avi12.intellijsvelte.ui.style.effects

// Tags and entities of Swing's HTML text, which a transform leaves alone
private val MARKUP = Regex("<[^>]*>|&#?\\w+;")
private const val HTML_PREFIX = "<html>"

/** The text a component shows for the one the app wrote: `text-transform`, and `word-spacing` as filler spaces. */
internal object DisplayText {
  /** [filler] is what each space gets after it, empty for no word spacing. */
  fun show(
    text: String,
    transform: TextTransform,
    filler: String
  ): String {
    val isHtml = text.startsWith(HTML_PREFIX, ignoreCase = true)
    if (!isHtml) {
      return spaced(transformed(text, transform), filler)
    }
    val result = StringBuilder()
    var end = 0
    for (match in MARKUP.findAll(text)) {
      result.append(spaced(transformed(text.substring(end, match.range.first), transform), filler))
      result.append(match.value)
      end = match.range.last + 1
    }
    return result.append(spaced(transformed(text.substring(end), transform), filler)).toString()
  }

  private fun transformed(
    text: String,
    transform: TextTransform
  ): String =
    when (transform) {
      TextTransform.NONE -> text
      TextTransform.UPPERCASE -> text.uppercase()
      TextTransform.LOWERCASE -> text.lowercase()
      TextTransform.CAPITALIZE -> capitalized(text)
    }

  private fun capitalized(text: String): String {
    val result = StringBuilder(text)
    var isWordStart = true
    for (index in result.indices) {
      val character = result[index]
      val shouldRaise = isWordStart && character.isLetter()
      if (shouldRaise) {
        result.setCharAt(index, character.titlecaseChar())
      }
      val isSeparator = character.isWhitespace() || character == '-'
      // Punctuation before a word's first letter, as in "(one", leaves the word still to start
      isWordStart = isSeparator || (isWordStart && !character.isLetterOrDigit())
    }
    return result.toString()
  }

  private fun spaced(
    text: String,
    filler: String
  ): String = text.takeIf { filler.isEmpty() } ?: text.replace(" ", " $filler")
}
