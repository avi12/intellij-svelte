package com.avi12.intellijsvelte.diagnostics

import com.intellij.openapi.util.text.StringUtil

/** The tooltip link prefix the platform's `NavigationLinkHandler` opens: `#navigation/<absolute path>:<offset>`. */
private const val NAVIGATION_LINK = "#navigation/"

/**
 * The tooltip of a problem with related places: its message, then one link per place, labelled with the file's
 * name and the place's line (counted from 1, as the editor shows it) and followed by the place's message. Null
 * when there is no related place, so the annotation keeps its plain tooltip.
 */
internal fun relatedTooltip(
  message: String,
  related: List<RelatedLocation>,
  lineOf: (RelatedLocation) -> Int?
): String? {
  if (related.isEmpty()) {
    return null
  }
  val links =
    related.joinToString("") { place ->
      val name = place.path.substringAfterLast('/')
      val label = lineOf(place)?.let { "$name:${it + 1}" } ?: name
      val href = StringUtil.escapeXmlEntities("$NAVIGATION_LINK${place.path}:${place.start}")
      "<br/><a href=\"$href\">${StringUtil.escapeXmlEntities(label)}</a> ${StringUtil.escapeXmlEntities(place.message)}"
    }
  return "<html>${StringUtil.escapeXmlEntities(message)}$links</html>"
}
