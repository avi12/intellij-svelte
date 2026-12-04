package com.avi12.intellijsvelte.colors

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field
import java.awt.Color

/** A stretch of a document that stands for a color. */
internal data class DocumentColor(
  val start: Int,
  val end: Int,
  val color: Color
) {
  companion object {
    /** Reads the answer to `documentColors`; a color that cannot be read or a range outside the text is dropped. */
    fun parseAll(
      answer: JsonValue,
      textLength: Int
    ): List<DocumentColor> = answer.itemsOrEmpty().mapNotNull { parse(it, textLength) }

    private fun parse(
      value: JsonValue,
      textLength: Int
    ): DocumentColor? {
      val start = value.member(Field.START).intOrNull() ?: return null
      val end = value.member(Field.END).intOrNull() ?: return null
      val color = value.member(Field.COLOR).stringOrNull()?.let(CssHex::parse) ?: return null
      val isInside = start in 0..<end && end <= textLength
      return DocumentColor(start, end, color).takeIf { isInside }
    }
  }
}

/** Colors as the wire spells them: `#rrggbb`, or `#rrggbbaa` for one that is not opaque. */
internal object CssHex {
  private val SPELLING = Regex("#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})")
  private const val RADIX = 16
  private const val CHANNEL_DIGITS = 2
  private const val OPAQUE = 255

  fun parse(text: String): Color? {
    if (!SPELLING.matches(text)) {
      return null
    }
    val channels = text.drop(1).chunked(CHANNEL_DIGITS).map { it.toInt(RADIX) }
    val (red, green, blue) = channels
    return Color(red, green, blue, channels.getOrElse(ALPHA_INDEX) { OPAQUE })
  }

  fun format(color: Color): String {
    val alpha = listOf(color.alpha).filter { it != OPAQUE }
    return (listOf(color.red, color.green, color.blue) + alpha).joinToString("", prefix = "#") {
      it.toString(RADIX).padStart(CHANNEL_DIGITS, '0')
    }
  }

  private const val ALPHA_INDEX = 3
}
