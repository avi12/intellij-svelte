package com.avi12.intellijsvelte.language.images

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.wire.Field

/**
 * A picture the app draws, as it arrived: the source of an SVG, the bytes of a raster picture in base64 (whatever
 * format the JVM decodes, though the key says PNG), one character of a font, or a text set in a font.
 */
internal sealed interface ImageSource {
  data class Svg(
    val source: String
  ) : ImageSource

  data class Png(
    val base64: String
  ) : ImageSource

  /** Text of a [Typeset] drawn as a picture: a glyph is one code point, a label is any text. */
  data class Text(
    val text: String,
    val typeset: Typeset
  ) : ImageSource

  /** The font (a family, or a file that is loaded for it), color (`#rrggbb[aa]`, the editor's text color when null) and height in logical pixels of a drawn text. */
  data class Typeset(
    val fontFamily: String,
    val fontFile: String?,
    val color: String?,
    val size: Float?,
    val fontWeight: Int? = null,
    val fontStyle: FontSlant = FontSlant.NORMAL,
    val decoration: TextLine = TextLine.NONE
  )

  /** CSS `font-style`, by its wire name. */
  enum class FontSlant(
    val wireName: String
  ) {
    NORMAL("normal"),
    ITALIC("italic"),
    OBLIQUE("oblique");

    companion object {
      fun of(wireName: String?) = entries.firstOrNull { it.wireName == wireName } ?: NORMAL
    }
  }

  /** CSS `text-decoration-line`, by its wire name. */
  enum class TextLine(
    val wireName: String
  ) {
    NONE("none"),
    UNDERLINE("underline"),
    LINE_THROUGH("line-through");

    companion object {
      fun of(wireName: String?) = entries.firstOrNull { it.wireName == wireName } ?: NONE
    }
  }

  companion object {
    /** Reads `{ svg }`, `{ png }`, `{ glyph }` or `{ text, fontFamily }`; anything else is no picture. */
    fun of(value: JsonValue): ImageSource? =
      value.member(Field.SVG).stringOrNull()?.let(::Svg)
        ?: value.member(Field.PNG).stringOrNull()?.let(::Png)
        ?: glyph(value.member(Field.GLYPH))
        ?: text(value)

    private fun glyph(value: JsonValue): ImageSource? {
      val codePoint =
        value.member(Field.CODE_POINT).intOrNull()?.takeIf { Character.isValidCodePoint(it) } ?: return null
      return typeset(value)?.let { Text(String(Character.toChars(codePoint)), it) }
    }

    private fun text(value: JsonValue): ImageSource? {
      val text = value.member(Field.TEXT).stringOrNull()?.takeIf { it.isNotEmpty() } ?: return null
      return typeset(value)?.let { Text(text, it) }
    }

    private fun typeset(value: JsonValue): Typeset? {
      val family = value.member(Field.FONT_FAMILY).stringOrNull() ?: return null
      return Typeset(
        family,
        value.member(Field.FONT_FILE).stringOrNull(),
        value.member(Field.COLOR).stringOrNull(),
        value.member(Field.SIZE).doubleOrNull()?.toFloat(),
        value.member(StyleKey.FONT_WEIGHT).intOrNull(),
        FontSlant.of(value.member(StyleKey.FONT_STYLE).stringOrNull()),
        TextLine.of(value.member(StyleKey.TEXT_DECORATION).stringOrNull())
      )
    }
  }
}
