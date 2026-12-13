package com.avi12.intellijsvelte.completion.html

import com.avi12.intellijsvelte.completion.keywords.KeywordPage

/** The page of an IDE row in a markup tag: an attribute name, or a value of the attribute the caret is in. */
internal object HtmlPageRow {
  /** The page of [row] at [position] as the shared page type of a row; null when the table has none. */
  fun of(
    position: HtmlAttributePosition,
    row: String
  ): KeywordPage? {
    val table = HtmlAttributeTable.bundled
    val word = row.trim().trim('"', '\'')
    val attribute = position.attribute
    val page =
      attribute?.let { table.value(position.tag, it, word) }
        ?: table.attribute(position.tag, word).takeIf { attribute == null }
        ?: return null
    return KeywordPage(page.title, page.html, page.url, page.link)
  }
}
