package com.avi12.intellijsvelte.ui.style.text

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.length.Length

/** A line drawn with a text. */
internal enum class TextLine(
  override val wireName: String
) : Named {
  UNDERLINE("underline"),
  OVERLINE("overline"),
  THROUGH("line-through"),
  SPELLING("spelling-error"),
  GRAMMAR("grammar-error"),
  ;

  /** Whether it is a mark of the IDE's own, whose color and shape the style does not decide. */
  val isMark: Boolean
    get() = this == SPELLING || this == GRAMMAR
}

internal enum class TextLineStyle(
  override val wireName: String
) : Named {
  SOLID("solid"),
  DOUBLE("double"),
  DOTTED("dotted"),
  DASHED("dashed"),
  WAVY("wavy"),
}

/** How thick a line under a text is: the font's own measure, or a length, a percentage being of the font's size. */
internal data class LineThickness(
  val length: Length? = null
)

/** `text-decoration` and everything about its lines; null is what the font says. */
internal data class TextDecoration(
  val lines: Set<TextLine> = emptySet(),
  val style: TextLineStyle = TextLineStyle.SOLID,
  val color: Int? = null,
  val thickness: LineThickness? = null,
  val offset: Length? = null,
  val position: Set<String> = emptySet(),
  /** How much shorter the lines are than the text at its start and its end, in CSS pixels. */
  val insets: List<Double> = emptyList(),
  val isSkippingInk: Boolean = true
) {
  /** Whether it says more than the plain line a font can carry. */
  val isDrawn: Boolean
    get() {
      val isShaped = style != TextLineStyle.SOLID || color != null || thickness != null || insets.any { it > 0 }
      val isPlaced = offset != null || position.isNotEmpty() || !isSkippingInk
      val isMore = lines.size > 1 || TextLine.OVERLINE in lines || lines.any { it.isMark }
      return lines.isNotEmpty() && (isShaped || isPlaced || isMore)
    }

  companion object {
    // `auto` leaves enough between two underlined texts beside each other to tell them apart
    private const val AUTO_INSET = 0.5

    fun parse(json: JsonValue): TextDecoration {
      val words = json.words(StyleKey.TEXT_DECORATION)
      val inset = json.member(StyleKey.TEXT_DECORATION_INSET)
      val isAutomatic = inset.stringOrNull() == "auto"
      val thickness = json.member(StyleKey.TEXT_DECORATION_THICKNESS)
      return TextDecoration(
        lines = TextLine.entries.filter { it.wireName in words }.toSet(),
        style = json.named(StyleKey.TEXT_DECORATION_STYLE, TextLineStyle.entries) ?: TextLineStyle.SOLID,
        color = Style.parseColor(json.member(StyleKey.TEXT_DECORATION_COLOR).stringOrNull()),
        thickness =
          Length.of(thickness)?.let(::LineThickness)
            ?: LineThickness().takeIf { thickness.stringOrNull() != null },
        offset = Length.of(json.member(StyleKey.TEXT_UNDERLINE_OFFSET)),
        position = json.words(StyleKey.TEXT_UNDERLINE_POSITION),
        insets =
          if (isAutomatic) {
            listOf(AUTO_INSET, AUTO_INSET)
          } else {
            inset.itemsOrEmpty().mapNotNull { it.doubleOrNull() }
          },
        isSkippingInk = json.member(StyleKey.TEXT_DECORATION_SKIP_INK).stringOrNull() != "none"
      )
    }
  }
}

/** `text-emphasis`: a mark beside every character. */
internal data class Emphasis(
  val mark: String,
  val color: Int?,
  val isUnder: Boolean,
  val isLeft: Boolean
) {
  /** The mark itself; one without a shape is a circle, or a sesame dot in a vertical text. */
  fun shown(isVertical: Boolean): String =
    when (mark) {
      "filled" -> {
        if (isVertical) {
          "﹅"
        } else {
          "●"
        }
      }

      "open" -> {
        if (isVertical) {
          "﹆"
        } else {
          "○"
        }
      }

      else -> {
        mark
      }
    }

  companion object {
    fun parse(json: JsonValue): Emphasis? {
      val mark = json.member(StyleKey.TEXT_EMPHASIS_STYLE).stringOrNull()?.takeIf { it.isNotEmpty() } ?: return null
      val sides = json.words(StyleKey.TEXT_EMPHASIS_POSITION)
      return Emphasis(
        mark = mark,
        color = Style.parseColor(json.member(StyleKey.TEXT_EMPHASIS_COLOR).stringOrNull()),
        isUnder = "under" in sides,
        isLeft = "left" in sides
      )
    }
  }
}

/** `-webkit-text-stroke`: a line along the outline of every letter; a null color is the text's own. */
internal data class LetterStroke(
  val width: Double,
  val color: Int?,
  /** `paint-order`: whether the fill covers the inner half of the line. */
  val isUnderFill: Boolean
) {
  companion object {
    fun parse(json: JsonValue): LetterStroke? {
      val width = json.member(StyleKey.TEXT_STROKE_WIDTH).doubleOrNull()?.takeIf { it > 0 } ?: return null
      val order =
        json
          .member(StyleKey.PAINT_ORDER)
          .stringOrNull()
          .orEmpty()
          .split(' ')
      return LetterStroke(
        width = width,
        color = Style.parseColor(json.member(StyleKey.TEXT_STROKE_COLOR).stringOrNull()),
        isUnderFill = order.first() == "stroke"
      )
    }
  }
}

/** What is drawn with the letters of a text, and with what they are filled. */
internal data class Ornaments(
  val decoration: TextDecoration = TextDecoration(),
  val emphasis: Emphasis? = null,
  val fill: Int? = null,
  val stroke: LetterStroke? = null
) {
  val isDrawn: Boolean
    get() = decoration.isDrawn || emphasis != null || fill != null || stroke != null

  companion object {
    fun parse(json: JsonValue) =
      Ornaments(
        decoration = TextDecoration.parse(json),
        emphasis = Emphasis.parse(json),
        fill = Style.parseColor(json.member(StyleKey.TEXT_FILL_COLOR).stringOrNull()),
        stroke = LetterStroke.parse(json)
      )
  }
}
