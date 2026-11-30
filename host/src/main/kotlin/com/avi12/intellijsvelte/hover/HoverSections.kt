package com.avi12.intellijsvelte.hover

/** One provider's documentation for a place: the text it covers (for the title) and the HTML. */
internal data class HoverSection(
  val title: String,
  val html: String
)

/** What several hover providers say about one place, as the one popup the IDE shows. */
internal object HoverSections {
  private const val SEPARATOR = "<hr/>"

  /** The sections in provider order, under the first one's title and divided by a rule; null when none has anything to say. */
  fun merge(sections: List<HoverSection>): HoverSection? {
    val first = sections.firstOrNull() ?: return null
    return HoverSection(first.title, sections.joinToString(SEPARATOR) { it.html })
  }
}
