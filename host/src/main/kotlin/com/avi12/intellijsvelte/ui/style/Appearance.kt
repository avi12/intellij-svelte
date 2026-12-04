package com.avi12.intellijsvelte.ui.style

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull

internal enum class ScrollbarWidth(
  val wireName: String
) {
  AUTO("auto"),
  THIN("thin"),
  NONE("none")
}

/** A part of a component a stylesheet reaches with a pseudo-element; mirrors `Part` in `src/protocol/names/parts.ts`. */
internal enum class Part(
  val wireName: String
) {
  PLACEHOLDER("placeholder"),
  SELECTION("selection"),
  TRACK("track"),
  FILL("fill"),
  TOOLTIP("tooltip")
}

/** The painting properties of a component beyond its layout, as the `style` attribute carries them. */
internal data class Appearance(
  val borderWidth: Int? = null,
  val borderColor: Int? = null,
  val borderRadius: Int? = null,
  val accentColor: Int? = null,
  val caretColor: Int? = null,
  val scrollbarThumb: Int? = null,
  val scrollbarTrack: Int? = null,
  val scrollbarWidth: ScrollbarWidth? = null,
  val isUnderlined: Boolean? = null
) {
  companion object {
    fun parse(json: JsonValue): Appearance {
      fun color(key: String) = Style.parseColor(json.member(key).stringOrNull())

      return Appearance(
        borderWidth = json.member(StyleKey.BORDER_WIDTH).intOrNull(),
        borderColor = color(StyleKey.BORDER_COLOR),
        borderRadius = json.member(StyleKey.BORDER_RADIUS).intOrNull(),
        accentColor = color(StyleKey.ACCENT_COLOR),
        caretColor = color(StyleKey.CARET_COLOR),
        scrollbarThumb = color(StyleKey.SCROLLBAR_THUMB),
        scrollbarTrack = color(StyleKey.SCROLLBAR_TRACK),
        scrollbarWidth =
          ScrollbarWidth.entries.firstOrNull {
            it.wireName == json.member(StyleKey.SCROLLBAR_WIDTH).stringOrNull()
          },
        isUnderlined = json.member(StyleKey.TEXT_DECORATION).stringOrNull()?.let { it == "underline" }
      )
    }
  }
}
