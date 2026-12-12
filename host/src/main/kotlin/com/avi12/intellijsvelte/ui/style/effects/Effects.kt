package com.avi12.intellijsvelte.ui.style.effects

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.StyleKey

private const val SHADOW_WORDS = 6
private const val SHADOW_LENGTHS = 4
private const val MEDIUM_OUTLINE = 3.0

/** One `box-shadow` or `text-shadow`, in CSS pixels; a null color is the element's text color. */
internal data class Shadow(
  val x: Double,
  val y: Double,
  val blur: Double,
  val spread: Double,
  val color: Int?,
  val isInset: Boolean
) {
  companion object {
    /** Reads `x y blur spread color inset`, as the style engine writes it. */
    fun parse(text: String?): Shadow? {
      val words = text?.split(' ') ?: return null
      val isWordsSHADOWWORDSDifferent = words.size != SHADOW_WORDS
      if (isWordsSHADOWWORDSDifferent) {
        return null
      }
      val lengths = words.take(SHADOW_LENGTHS).mapNotNull(String::toDoubleOrNull)
      val isLengthsSHADOWLENGTHSDifferent = lengths.size != SHADOW_LENGTHS
      if (isLengthsSHADOWLENGTHSDifferent) {
        return null
      }
      val values = lengths.iterator()
      return Shadow(
        x = values.next(),
        y = values.next(),
        blur = values.next(),
        spread = values.next(),
        color = Style.parseColor(words[SHADOW_LENGTHS]),
        isInset = words.last() == "1"
      )
    }
  }
}

internal enum class OutlineStyle(
  val wireName: String
) {
  NONE("none"),
  SOLID("solid"),
  DASHED("dashed"),
  DOTTED("dotted")
}

/** A line around a box that takes no room; a null color is the element's text color. */
internal data class Outline(
  val width: Double,
  val style: OutlineStyle = OutlineStyle.SOLID,
  val color: Int? = null,
  val offset: Double = 0.0
)

internal enum class TextTransform(
  val wireName: String
) {
  NONE("none"),
  UPPERCASE("uppercase"),
  LOWERCASE("lowercase"),
  CAPITALIZE("capitalize")
}

/** `line-height`: CSS pixels, or a share of the font size. */
internal data class LineHeight(
  val pixels: Double? = null,
  val ratio: Double? = null
)

/** What the native components have no setting for, which the host paints or writes itself. */
internal data class Effects(
  val opacity: Double = 1.0,
  val boxShadows: List<Shadow> = emptyList(),
  val textShadows: List<Shadow> = emptyList(),
  val outline: Outline? = null,
  val textTransform: TextTransform = TextTransform.NONE,
  val wordSpacing: Double = 0.0,
  val textIndent: Double = 0.0,
  val lineHeight: LineHeight? = null,
  val backgrounds: List<BackgroundLayer> = emptyList(),
  val transform: Transform = Transform(),
  val filters: List<Filter> = emptyList()
) {
  /** Whether the shown text differs from the one the app wrote. */
  val isTextRewritten: Boolean
    get() = textTransform != TextTransform.NONE || wordSpacing > 0

  companion object {
    fun parse(json: JsonValue): Effects {
      fun number(key: String) = json.member(key).doubleOrNull()

      fun shadows(key: String) = json.member(key).itemsOrEmpty().mapNotNull { Shadow.parse(it.stringOrNull()) }

      val pixels = number(StyleKey.LINE_HEIGHT)
      val ratio = number(StyleKey.LINE_HEIGHT_RATIO)
      val transform = json.member(StyleKey.TEXT_TRANSFORM).stringOrNull()
      return Effects(
        opacity = number(StyleKey.OPACITY) ?: 1.0,
        boxShadows = shadows(StyleKey.BOX_SHADOW),
        textShadows = shadows(StyleKey.TEXT_SHADOW),
        outline = outline(json),
        textTransform = TextTransform.entries.firstOrNull { it.wireName == transform } ?: TextTransform.NONE,
        wordSpacing = number(StyleKey.WORD_SPACING) ?: 0.0,
        textIndent = number(StyleKey.TEXT_INDENT) ?: 0.0,
        lineHeight = LineHeight(pixels, ratio).takeIf { pixels != null || ratio != null },
        backgrounds = BackgroundLayer.parse(json),
        transform = Transform.parse(json),
        filters = json.member(StyleKey.FILTER).itemsOrEmpty().mapNotNull { Filter.parse(it.stringOrNull()) }
      )
    }

    private fun outline(json: JsonValue): Outline? {
      val name = json.member(StyleKey.OUTLINE_STYLE).stringOrNull()
      val style = OutlineStyle.entries.firstOrNull { it.wireName == name }
      val fallback = MEDIUM_OUTLINE.takeIf { style != null } ?: 0.0
      val width = json.member(StyleKey.OUTLINE_WIDTH).doubleOrNull() ?: fallback
      val isHidden = width <= 0 || style == OutlineStyle.NONE
      if (isHidden) {
        return null
      }
      return Outline(
        width = width,
        style = style ?: OutlineStyle.SOLID,
        color = Style.parseColor(json.member(StyleKey.OUTLINE_COLOR).stringOrNull()),
        offset = json.member(StyleKey.OUTLINE_OFFSET).doubleOrNull() ?: 0.0
      )
    }
  }
}
