package com.avi12.intellijsvelte.highlighting

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field
import java.awt.Font

/** A style's font, as `FontStyle` of `src/theme/types.ts` spells it, with the `java.awt.Font` style it draws. */
internal enum class StyleFont(
  val wireName: String,
  val fontType: Int
) {
  PLAIN("normal", Font.PLAIN),
  BOLD("bold", Font.BOLD),
  ITALIC("italic", Font.ITALIC),
  BOLD_ITALIC("bold italic", Font.BOLD or Font.ITALIC)
}

/**
 * One style of a highlighting provider, as the build described it: the unique name of its color scheme key, its
 * name on the settings page, the key it inherits from, and what it draws over that until the user recolors it.
 */
internal data class HighlightStyle(
  val name: String,
  val key: String,
  val displayName: String,
  val inheritsFrom: String?,
  val foreground: String?,
  val background: String?,
  val font: StyleFont?
) {
  /** Whether it draws anything over the key it inherits from. */
  val hasOwnLook: Boolean get() = foreground != null || background != null || font != null

  companion object {
    /** The styles a provider's entry lists; one without a name or a key is none. */
    fun parseAll(settings: JsonValue): List<HighlightStyle> =
      settings.member(Field.STYLES).itemsOrEmpty().mapNotNull(::parse)

    private fun parse(value: JsonValue): HighlightStyle? {
      val name = value.member(Field.NAME).stringOrNull()?.takeIf { it.isNotEmpty() } ?: return null
      val key = value.member(Field.KEY).stringOrNull()?.takeIf { it.isNotEmpty() } ?: return null
      val font = value.member(Field.FONT_STYLE).stringOrNull()
      return HighlightStyle(
        name,
        key,
        value.member(Field.DISPLAY_NAME).stringOrNull() ?: name,
        value.member(Field.INHERITS_FROM).stringOrNull(),
        value.member(Field.FOREGROUND).stringOrNull(),
        value.member(Field.BACKGROUND).stringOrNull(),
        StyleFont.entries.firstOrNull { it.wireName == font }
      )
    }
  }
}

/** One stretch the app paints, in one of its provider's styles. */
internal data class Highlight(
  val start: Int,
  val end: Int,
  val style: HighlightStyle
)

/**
 * Reads the answer to `highlighting`: a stretch outside the text, empty, or in a style its provider did not declare
 * is dropped, since the app's answer is never trusted to fit the document.
 */
internal fun parseHighlights(
  answer: JsonValue,
  styles: List<HighlightStyle>,
  textLength: Int
): List<Highlight> {
  val byName = styles.associateBy { it.name }
  return answer.itemsOrEmpty().mapNotNull { value ->
    val start = value.member(Field.START).intOrNull() ?: return@mapNotNull null
    val end = value.member(Field.END).intOrNull() ?: return@mapNotNull null
    val style = value.member(Field.STYLE).stringOrNull()?.let(byName::get) ?: return@mapNotNull null
    val isInside = start in 0 until end && end <= textLength
    Highlight(start, end, style).takeIf { isInside }
  }
}
