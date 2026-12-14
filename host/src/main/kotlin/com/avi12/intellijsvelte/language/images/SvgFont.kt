package com.avi12.intellijsvelte.language.images

import com.intellij.util.ui.JBFont

private val ROOT = Regex("""<svg\b[^>]*>""")
private val OWN_FONT = Regex("""\sfont-family\s*=""")
private val FONT_LIST = Regex("""(font-family\s*(?:=\s*["']|:\s*))([^"';}>]*)""")
private val UI_FAMILY = Regex("""(?<![\w-])system-ui(?![\w-])""")
private const val STAND_IN = "sans-serif"

/** The family of the IDE's UI font, which every picture's words are set in. */
internal fun uiFontFamily(): String = JBFont.label().family

/**
 * The SVG with its words in the IDE's UI font [family]: `system-ui` in a font list (the shared picture font of the
 * framework) becomes that family, and a root that names no font gets it, since the SVG renderer would fall back to
 * a serif face. A list that names another family keeps it.
 */
internal fun svgWithIdeFont(
  svg: String,
  family: String
): String {
  val mapped =
    FONT_LIST.replace(svg) { match ->
      val (prefix, list) = match.destructured
      prefix + UI_FAMILY.replace(list) { family }
    }
  val root = ROOT.find(mapped) ?: return mapped
  if (OWN_FONT.containsMatchIn(root.value)) {
    return mapped
  }
  val insertAt = root.range.first + "<svg".length
  return mapped.substring(0, insertAt) + " font-family=\"$family, $STAND_IN\"" + mapped.substring(insertAt)
}
