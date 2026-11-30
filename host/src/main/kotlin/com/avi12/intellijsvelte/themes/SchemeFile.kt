package com.avi12.intellijsvelte.themes

import com.avi12.intellijsvelte.decorations.HexColors
import java.awt.Color

/** One text attribute of a colour scheme file; a part the file leaves out is null. */
internal data class SchemeAttribute(
  val foreground: Color?,
  val background: Color?,
  val fontType: Int?
)

/** The editor colours and text attributes of a colour scheme file, by their names. */
internal data class SchemeFile(
  val name: String,
  val colors: Map<String, Color>,
  val attributes: Map<String, SchemeAttribute>
)

private val SCHEME_NAME = Regex("""<scheme\s+name="([^"]*)"""")
private val COLORS = Regex("""<colors>(.*?)</colors>""", RegexOption.DOT_MATCHES_ALL)
private val ATTRIBUTES = Regex("""<attributes>(.*?)</attributes>""", RegexOption.DOT_MATCHES_ALL)
private val OPTION = Regex("""<option\s+name="([^"]+)"\s+value="([^"]*)"""")
private val ATTRIBUTE = Regex("""<option\s+name="([^"]+)"[^>]*?>\s*<value>(.*?)</value>""", RegexOption.DOT_MATCHES_ALL)

private fun hex(digits: String?): Color? = digits?.let { HexColors.parse("#$it") }

/** Reads the file the build writes (`src/theme/render.ts`), or null for text that is no scheme. */
internal fun schemeFile(xml: String): SchemeFile? {
  val name = SCHEME_NAME.find(xml)?.groupValues?.get(1) ?: return null
  val colorsBlock =
    COLORS
      .find(xml)
      ?.groupValues
      ?.get(1)
      .orEmpty()
  val colors =
    OPTION
      .findAll(colorsBlock)
      .mapNotNull { match ->
        hex(match.groupValues[2])?.let {
          match.groupValues[1] to
            it
        }
      }.toMap()
  val attributesBlock =
    ATTRIBUTES
      .find(xml)
      ?.groupValues
      ?.get(1)
      .orEmpty()
  val attributes =
    ATTRIBUTE.findAll(attributesBlock).associate { match ->
      val options = OPTION.findAll(match.groupValues[2]).associate { it.groupValues[1] to it.groupValues[2] }
      match.groupValues[1] to
        SchemeAttribute(
          foreground = hex(options["FOREGROUND"]),
          background = hex(options["BACKGROUND"]),
          fontType = options["FONT_TYPE"]?.toIntOrNull()
        )
    }
  return SchemeFile(name, colors, attributes)
}
