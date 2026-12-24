package com.avi12.intellijsvelte.ui.style.effects

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.box.BoxPaint
import com.avi12.intellijsvelte.ui.style.box.LineStyle
import com.avi12.intellijsvelte.ui.style.text.words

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
    /** Reads `{x, y, blur, spread, color, isInset}`, as the style engine writes it. */
    fun of(json: JsonValue): Shadow? {
      fun length(key: String): Double? = json.member(key).doubleOrNull()
      val across = length("x") ?: return null
      val down = length("y") ?: return null
      val blur = length("blur") ?: return null
      return Shadow(
        x = across,
        y = down,
        blur = blur,
        spread = length("spread") ?: return null,
        color = json.member("color").intOrNull(),
        isInset = json.member("isInset").booleanOrNull() ?: false
      )
    }
  }
}

/** A line around a box that takes no room; a null color is the element's text color. */
internal data class Outline(
  val width: Double,
  val style: LineStyle = LineStyle.SOLID,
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

/** The other forms `text-transform` gives letters, beside their case. */
internal data class LetterForms(
  val isFullWidth: Boolean = false,
  val isFullSizeKana: Boolean = false,
  /** Whether a text of one letter is a variable of a formula, and leans. */
  val isMath: Boolean = false
)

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
  val letterForms: LetterForms = LetterForms(),
  val wordSpacing: Double = 0.0,
  val textIndent: Double = 0.0,
  val lineHeight: LineHeight? = null,
  val backgrounds: List<BackgroundLayer> = emptyList(),
  val transform: Transform = Transform(),
  val eye: Eye? = null,
  val filters: List<Filter> = emptyList(),
  val box: BoxPaint = BoxPaint()
) {
  /** Whether the shown text differs from the one the app wrote. */
  val isTextRewritten: Boolean
    get() = textTransform != TextTransform.NONE || letterForms != LetterForms() || wordSpacing > 0

  companion object {
    fun parse(json: JsonValue): Effects {
      fun number(key: String) = json.member(key).doubleOrNull()

      fun shadows(key: String) = json.member(key).itemsOrEmpty().mapNotNull(Shadow::of)

      val pixels = number(StyleKey.LINE_HEIGHT)
      val ratio = number(StyleKey.LINE_HEIGHT_RATIO)
      val transforms = json.words(StyleKey.TEXT_TRANSFORM)
      return Effects(
        opacity = number(StyleKey.OPACITY) ?: 1.0,
        boxShadows = shadows(StyleKey.BOX_SHADOW),
        textShadows = shadows(StyleKey.TEXT_SHADOW),
        outline = outline(json),
        textTransform = TextTransform.entries.firstOrNull { it.wireName in transforms } ?: TextTransform.NONE,
        letterForms =
          LetterForms(
            "full-width" in transforms,
            "full-size-kana" in transforms,
            "math-auto" in transforms
          ),
        wordSpacing = number(StyleKey.WORD_SPACING) ?: 0.0,
        textIndent = number(StyleKey.TEXT_INDENT) ?: 0.0,
        lineHeight = LineHeight(pixels, ratio).takeIf { pixels != null || ratio != null },
        backgrounds = BackgroundLayer.parse(json),
        transform = Transform.parse(json),
        eye = Eye.parse(json),
        filters = json.member(StyleKey.FILTER).itemsOrEmpty().mapNotNull(Filter::of),
        box = BoxPaint.parse(json)
      )
    }

    private fun outline(json: JsonValue): Outline? {
      val style = LineStyle.of(json.member(StyleKey.OUTLINE_STYLE))
      val fallback = MEDIUM_OUTLINE.takeIf { style != null } ?: 0.0
      val width = json.member(StyleKey.OUTLINE_WIDTH).doubleOrNull() ?: fallback
      val isHidden = width <= 0 || style?.isDrawn == false
      if (isHidden) {
        return null
      }
      return Outline(
        width = width,
        style = style ?: LineStyle.SOLID,
        color = Style.parseColor(json.member(StyleKey.OUTLINE_COLOR).stringOrNull()),
        offset = json.member(StyleKey.OUTLINE_OFFSET).doubleOrNull() ?: 0.0
      )
    }
  }
}
