package com.avi12.intellijsvelte.ui.style

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull

internal enum class ScrollbarWidth(
  val wireName: String
) {
  AUTO("auto"),
  THIN("thin"),
  NONE("none"),
}

/** `text-align`: where one line of text sits; `left` and `right` hold in a right-to-left locale too. */
internal enum class TextAlign(
  val wireName: String
) {
  START("start"),
  CENTER("center"),
  END("end"),
  LEFT("left"),
  RIGHT("right"),
}

private val UNWRAPPED = setOf("pre", "nowrap")

/** A part of a component a stylesheet reaches with a pseudo-element; mirrors `Part` in `src/protocol/names/parts.ts`. */
internal enum class Part(
  val wireName: String
) {
  PLACEHOLDER("placeholder"),
  SELECTION("selection"),
  TRACK("track"),
  FILL("fill"),
  TOOLTIP("tooltip"),
  BEFORE("before"),
  AFTER("after"),
  MARKER("marker"),
  FIRST_LETTER("first-letter"),
  FIRST_LINE("first-line"),
  BACKDROP("backdrop"),
  CHECKMARK("checkmark"),
  PICKER("picker"),
  PICKER_ICON("picker-icon")
}

/** What one side of a box says of its own border; null leaves it to `border`. */
internal data class SideBorder(
  val width: Int? = null,
  val color: Int? = null
)

/** `border-top` and the others, which win over `border` on their side. */
internal data class SideBorders(
  val top: SideBorder = SideBorder(),
  val right: SideBorder = SideBorder(),
  val bottom: SideBorder = SideBorder(),
  val left: SideBorder = SideBorder()
) {
  val widest: Int
    get() = listOf(top, right, bottom, left).maxOf { it.width ?: 0 }

  /** Every side as it is painted: its own width and color, else the box's [width] and [color]. */
  fun over(
    width: Int?,
    color: Int?
  ): SideBorders {
    fun resolved(side: SideBorder) = SideBorder(side.width ?: width ?: 0, side.color ?: color)

    return SideBorders(resolved(top), resolved(right), resolved(bottom), resolved(left))
  }

  companion object {
    fun parse(json: JsonValue): SideBorders? {
      fun side(
        widthKey: String,
        colorKey: String
      ) = SideBorder(json.member(widthKey).intOrNull(), Style.parseColor(json.member(colorKey).stringOrNull()))

      val sides =
        SideBorders(
          side(StyleKey.BORDER_TOP_WIDTH, StyleKey.BORDER_TOP_COLOR),
          side(StyleKey.BORDER_RIGHT_WIDTH, StyleKey.BORDER_RIGHT_COLOR),
          side(StyleKey.BORDER_BOTTOM_WIDTH, StyleKey.BORDER_BOTTOM_COLOR),
          side(StyleKey.BORDER_LEFT_WIDTH, StyleKey.BORDER_LEFT_COLOR)
        )
      return sides.takeUnless { it == SideBorders() }
    }
  }
}

/** The painting properties of a component beyond its layout, as the `style` attribute carries them. */
internal data class Appearance(
  val borderWidth: Int? = null,
  val borderColor: Int? = null,
  val borderRadius: Int? = null,
  val borderSides: SideBorders? = null,
  val accentColor: Int? = null,
  val caretColor: Int? = null,
  val scrollbarThumb: Int? = null,
  val scrollbarTrack: Int? = null,
  val scrollbarWidth: ScrollbarWidth? = null,
  val isUnderlined: Boolean? = null,
  val isStruckThrough: Boolean? = null,
  val letterSpacing: Double? = null,
  val textAlign: TextAlign? = null,
  val isWrapping: Boolean? = null
) {
  /** Whether the font has to carry a decoration or a spacing. */
  val hasFontAttributes: Boolean
    get() = listOf(isUnderlined, isStruckThrough, letterSpacing).any { it != null }

  companion object {
    fun parse(json: JsonValue): Appearance {
      fun color(key: String) = Style.parseColor(json.member(key).stringOrNull())

      return Appearance(
        borderWidth = json.member(StyleKey.BORDER_WIDTH).intOrNull(),
        borderColor = color(StyleKey.BORDER_COLOR),
        borderRadius = json.member(StyleKey.BORDER_RADIUS).intOrNull(),
        borderSides = SideBorders.parse(json),
        accentColor = color(StyleKey.ACCENT_COLOR),
        caretColor = color(StyleKey.CARET_COLOR),
        scrollbarThumb = color(StyleKey.SCROLLBAR_THUMB),
        scrollbarTrack = color(StyleKey.SCROLLBAR_TRACK),
        scrollbarWidth =
          ScrollbarWidth.entries.firstOrNull {
            it.wireName == json.member(StyleKey.SCROLLBAR_WIDTH).stringOrNull()
          },
        isUnderlined = json.member(StyleKey.TEXT_DECORATION).stringOrNull()?.let { it == "underline" },
        isStruckThrough = json.member(StyleKey.TEXT_DECORATION).stringOrNull()?.let { it == "line-through" },
        letterSpacing = json.member(StyleKey.LETTER_SPACING).doubleOrNull(),
        textAlign = TextAlign.entries.firstOrNull { it.wireName == json.member(StyleKey.TEXT_ALIGN).stringOrNull() },
        isWrapping = json.member(StyleKey.WHITE_SPACE).stringOrNull()?.let { it !in UNWRAPPED }
      )
    }
  }
}
