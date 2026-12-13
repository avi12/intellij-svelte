package com.avi12.intellijsvelte.language.images

import java.awt.Color

private val ROOT = Regex("""<svg\b[^>]*>""")
private val OWN_COLOR = Regex("""\scolor\s*=""")

/**
 * The SVG with `currentColor` resolved to [color], as a browser resolves it to the text colour around the picture:
 * the root gets that `color`, unless it names its own.
 */
internal fun svgWithCurrentColor(
  svg: String,
  color: Color
): String {
  val root = ROOT.find(svg) ?: return svg
  if (OWN_COLOR.containsMatchIn(root.value)) {
    return svg
  }
  val hex = "#%02x%02x%02x".format(color.red, color.green, color.blue)
  val insertAt = root.range.first + "<svg".length
  return svg.substring(0, insertAt) + " color=\"$hex\"" + svg.substring(insertAt)
}
