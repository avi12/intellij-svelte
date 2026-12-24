package com.avi12.intellijsvelte.ui.style.box

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.StyleKey

private const val MEDIUM = 3.0
private const val CURRENT_COLOR = "currentcolor"

/** How a border or an outline is drawn; `AUTO` is the IDE's focus ring, which only an outline has. */
internal enum class LineStyle(
  val wireName: String
) {
  NONE("none"),
  HIDDEN("hidden"),
  AUTO("auto"),
  SOLID("solid"),
  DASHED("dashed"),
  DOTTED("dotted"),
  DOUBLE("double"),
  GROOVE("groove"),
  RIDGE("ridge"),
  INSET("inset"),
  OUTSET("outset");

  val isDrawn: Boolean
    get() = this != NONE && this != HIDDEN

  companion object {
    fun of(json: JsonValue): LineStyle? {
      val name = json.stringOrNull()
      return entries.firstOrNull { it.wireName == name }
    }
  }
}

/** A color a stylesheet wrote: its ARGB bits, or none for `currentcolor`, the color of the element's text. */
internal data class BoxColor(
  val argb: Int?
) {
  companion object {
    val CURRENT = BoxColor(null)

    fun of(json: JsonValue): BoxColor? {
      val text = json.stringOrNull() ?: return null
      return CURRENT.takeIf { text == CURRENT_COLOR } ?: Style.parseColor(text)?.let(::BoxColor)
    }
  }
}

/** One side of a border in CSS pixels; with no color it is the theme's own border color. */
internal data class BorderLine(
  val width: Double = 0.0,
  val style: LineStyle = LineStyle.SOLID,
  val color: BoxColor? = null
) {
  val isDrawn: Boolean
    get() = width > 0 && style.isDrawn
}

/** The border of a box, side by side. */
internal data class Borders(
  val top: BorderLine = BorderLine(),
  val right: BorderLine = BorderLine(),
  val bottom: BorderLine = BorderLine(),
  val left: BorderLine = BorderLine(),
  /** Whether the style says what the border is, `border: none` included. */
  val isAsked: Boolean = false
) {
  val sides: List<BorderLine>
    get() = listOf(top, right, bottom, left)

  val isDrawn: Boolean
    get() = sides.any { it.isDrawn }

  /** Whether one line goes all the way round. */
  val isUniform: Boolean
    get() = sides.all { it == top }

  companion object {
    private const val LEFT_SIDE = 3

    fun parse(json: JsonValue): Borders {
      val whole = SideKeys(StyleKey.BORDER_WIDTH, StyleKey.BORDER_STYLE, StyleKey.BORDER_COLOR)
      val sides =
        listOf(
          SideKeys(StyleKey.BORDER_TOP_WIDTH, StyleKey.BORDER_TOP_STYLE, StyleKey.BORDER_TOP_COLOR),
          SideKeys(StyleKey.BORDER_RIGHT_WIDTH, StyleKey.BORDER_RIGHT_STYLE, StyleKey.BORDER_RIGHT_COLOR),
          SideKeys(StyleKey.BORDER_BOTTOM_WIDTH, StyleKey.BORDER_BOTTOM_STYLE, StyleKey.BORDER_BOTTOM_COLOR),
          SideKeys(StyleKey.BORDER_LEFT_WIDTH, StyleKey.BORDER_LEFT_STYLE, StyleKey.BORDER_LEFT_COLOR)
        )
      val lines = sides.map { it.read(json, whole) }
      val isAsked = (sides + whole).any { it.isAsked(json) }
      return Borders(lines[0], lines[1], lines[2], lines[LEFT_SIDE], isAsked)
    }
  }
}

private class SideKeys(
  private val width: String,
  private val style: String,
  private val color: String
) {
  fun isAsked(json: JsonValue): Boolean =
    json.member(width).doubleOrNull() != null || LineStyle.of(json.member(style)) != null

  /** The side's own keys, then those of the [whole] box. A width alone is a solid line, a style alone a medium one. */
  fun read(
    json: JsonValue,
    whole: SideKeys
  ): BorderLine {
    val drawn = LineStyle.of(json.member(style)) ?: LineStyle.of(json.member(whole.style))
    val written = json.member(width).doubleOrNull() ?: json.member(whole.width).doubleOrNull()
    val fallback = MEDIUM.takeIf { drawn?.isDrawn == true } ?: 0.0
    return BorderLine(
      width = (written ?: fallback).takeIf { drawn?.isDrawn != false } ?: 0.0,
      style = drawn ?: LineStyle.SOLID,
      color = BoxColor.of(json.member(color)) ?: BoxColor.of(json.member(whole.color))
    )
  }
}
