package com.avi12.intellijsvelte.hover

/** One provider's documentation for a place: the text it covers (for the title) and the HTML. */
internal data class HoverSection(
  val title: String,
  val html: String
)

/** What several hover providers say about one place, as the one popup the IDE shows. */
internal object HoverSections {
  private const val SEPARATOR = "<hr/>"

  private val LINK =
    Regex(
      """<a\s[^>]*?href\s*=\s*"([^"]*)"[^>]*>.*?</a>""",
      setOf(RegexOption.IGNORE_CASE, RegexOption.DOT_MATCHES_ALL)
    )

  // What a left-out link leaves of a row of links divided by " | ": two dividers in a row, or one at an end
  private val DOUBLE_DIVIDER = Regex("""\s\|(\s*\|)+\s""")
  private val EDGE_DIVIDER = Regex("""(<p>|^)\s\|\s|\s\|\s(</p>|$)""", RegexOption.IGNORE_CASE)
  private val EMPTY_PARAGRAPH = Regex("""<p>\s*</p>""", RegexOption.IGNORE_CASE)
  private const val DIVIDER = " | "

  /**
   * The sections in provider order, under the first one's title and divided by a rule, each page linked once: a link
   * an earlier section shows is left out of a later one; null when none has anything to say.
   */
  fun merge(sections: List<HoverSection>): HoverSection? {
    val first = sections.firstOrNull() ?: return null
    val seen = mutableSetOf<String>()
    return HoverSection(first.title, sections.joinToString(SEPARATOR) { withoutSeen(it.html, seen) })
  }

  private fun withoutSeen(
    html: String,
    seen: MutableSet<String>
  ): String {
    val shown = mutableSetOf<String>()
    val trimmed =
      LINK.replace(html) { match ->
        val url = match.groupValues[1]
        val isRepeated = url in seen
        if (isRepeated) {
          return@replace ""
        }
        shown += url
        match.value
      }
    seen += shown
    val isUntouched = trimmed == html
    if (isUntouched) {
      return html
    }
    val rows = DOUBLE_DIVIDER.replace(trimmed, DIVIDER)
    val edges = EDGE_DIVIDER.replace(rows) { it.groupValues[1] + it.groupValues[2] }
    return EMPTY_PARAGRAPH.replace(edges, "")
  }
}
