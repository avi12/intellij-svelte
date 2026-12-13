package com.avi12.intellijsvelte.completion.html

/** Where a completion is in a markup tag: the tag, the attribute, and whether it is the attribute's value. */
internal data class HtmlAttributePosition(
  val tag: String,
  val attribute: String?
) {
  /** Whether the caret is in the value of [attribute] rather than on a name. */
  val isValue: Boolean get() = attribute != null

  companion object {
    private const val LOOK_BEHIND = 600

    // The last `<tag`, then attributes, with no `>` since; a trailing `name=` plus an open quote is a value
    private val IN_TAG = Regex("""<([A-Za-z][\w.:-]*)(?:\s+[^<>]*?)?$""")
    private val VALUE = Regex("""(?:^|\s)([A-Za-z_:][\w:.-]*)\s*=\s*(?:"[^"]*|'[^']*)?$""")

    /** The tag position of [offset] in [text]; null outside a start tag. */
    fun of(
      text: String,
      offset: Int
    ): HtmlAttributePosition? {
      val start = (offset - LOOK_BEHIND).coerceAtLeast(0)
      val before = text.substring(start, offset.coerceIn(start, text.length))
      val tag = IN_TAG.find(before)?.groupValues?.get(1) ?: return null
      val inside = before.substring(before.lastIndexOf("<$tag"))
      val attribute = VALUE.find(inside)?.groupValues?.get(1)
      return HtmlAttributePosition(tag, attribute)
    }
  }
}
