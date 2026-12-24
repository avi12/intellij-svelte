package com.avi12.intellijsvelte.ui.style.box

import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.StyleKey

private val ROOT = Regex("""<svg\b[^>]*>""")
private val OWN_STYLE = Regex("""(\sstyle\s*=\s*)(["'])""")
private const val CURRENT_COLOR = "currentcolor"
private const val SVG_CURRENT_COLOR = "currentColor"

/** What a stylesheet says of the shapes of an SVG, which take it where the SVG itself does not say. */
internal data class SvgPaint(
  private val properties: Map<String, String> = emptyMap()
) {
  /** The SVG with these as the style of its root, under what the root's own style says. */
  fun applyTo(
    svg: String,
    /** The color of the element's text, null for the theme's. */
    text: String?
  ): String {
    if (properties.isEmpty()) {
      return svg
    }
    val root = ROOT.find(svg) ?: return svg
    val style =
      properties.entries.joinToString(";") { (name, value) ->
        val current = (text ?: SVG_CURRENT_COLOR).takeIf { value == CURRENT_COLOR }
        "$name:${current ?: value}"
      }
    val own = OWN_STYLE.find(root.value)
    val painted =
      own?.let { root.value.replaceRange(it.range, "${it.value}$style;") }
        ?: root.value.replaceFirst("<svg", """<svg style="$style"""")
    return svg.replaceRange(root.range, painted)
  }

  companion object {
    private val NAMES =
      mapOf(
        StyleKey.FILL to "fill",
        StyleKey.FILL_OPACITY to "fill-opacity",
        StyleKey.FILL_RULE to "fill-rule",
        StyleKey.STROKE to "stroke",
        StyleKey.STROKE_OPACITY to "stroke-opacity",
        StyleKey.STROKE_WIDTH to "stroke-width",
        StyleKey.STROKE_LINECAP to "stroke-linecap",
        StyleKey.STROKE_LINEJOIN to "stroke-linejoin",
        StyleKey.STROKE_MITERLIMIT to "stroke-miterlimit",
        StyleKey.STROKE_DASHARRAY to "stroke-dasharray",
        StyleKey.STROKE_DASHOFFSET to "stroke-dashoffset",
        StyleKey.PAINT_ORDER to "paint-order"
      )

    fun parse(json: JsonValue): SvgPaint =
      SvgPaint(
        NAMES
          .mapNotNull { (key, name) ->
            val value = json.member(key)
            val written = value.stringOrNull() ?: (value as? JsonNumber)?.value?.toString()
            written?.let { name to it }
          }.toMap()
      )
  }
}
