package com.avi12.intellijsvelte.completion.html

import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull

/** The one-sentence page of a standard HTML attribute or of one of its values, with the page it links. */
internal data class HtmlPage(
  val title: String,
  val description: String,
  val url: String
) {
  /** The popup HTML: the title, the description, then the link, laid out the same for every row. */
  val html: String
    get() = "<b>${escape(title)}</b><p>${escape(description)}</p>$link"

  /** The link row alone, which a row that has its own description takes after it. */
  val link: String
    get() = "<p><a href=\"${escape(url)}\">${label()}</a></p>"

  private fun label(): String {
    val isMdn = url.contains(MDN_HOST)
    return if (isMdn) {
      MDN_LABEL
    } else {
      REFERENCE_LABEL
    }
  }

  private fun escape(text: String): String =
    text
      .replace("&", "&amp;")
      .replace("<", "&lt;")
      .replace(">", "&gt;")
      .replace("\"", "&quot;")

  private companion object {
    const val MDN_HOST = "developer.mozilla.org"
    const val MDN_LABEL = "MDN Reference"
    const val REFERENCE_LABEL = "Reference"
  }
}

private data class HtmlValue(
  val description: String,
  val url: String?
)

private data class HtmlAttribute(
  val description: String,
  val url: String,
  val values: Map<String, HtmlValue>
)

/**
 * The page of every standard HTML attribute and value, from the table `bun run gen:html-attributes` writes (the
 * browser HTML data of VS Code's web custom data), so each row of a markup attribute completion on a standard
 * element is documented whether a plugin suggests it or only the IDE does.
 */
internal class HtmlAttributeDocs private constructor(
  private val attributes: Map<String, HtmlAttribute>
) {
  /** Whether the table documents the elements of [tag]: a standard one, written in lowercase without a dash. */
  fun covers(tag: String): Boolean = tag == tag.lowercase() && '-' !in tag && '.' !in tag && attributes.isNotEmpty()

  /** The page of attribute [name] on [tag], or on every element; null when the table does not know it. */
  fun attribute(
    tag: String,
    name: String
  ): HtmlPage? {
    val known = find(tag, name) ?: return null
    return HtmlPage(name, known.description, known.url)
  }

  /** The page of [value] of attribute [name] on [tag]; null when the table does not know the attribute or value. */
  fun value(
    tag: String,
    name: String,
    value: String
  ): HtmlPage? {
    val known = find(tag, name) ?: return null
    val own = known.values[value] ?: return null
    return HtmlPage("$name: $value", own.description, own.url ?: known.url)
  }

  private fun find(
    tag: String,
    name: String
  ): HtmlAttribute? = attributes["$tag$SEPARATOR$name"] ?: attributes["$GLOBAL$SEPARATOR$name"]

  /** Every row's key and whether it has a description and a link, so a test can name the rows that lack one. */
  fun incomplete(): List<String> =
    attributes.flatMap { (key, row) ->
      val isRowIncomplete = row.description.isBlank() || row.url.isBlank()
      val own =
        if (isRowIncomplete) {
          listOf(key)
        } else {
          emptyList()
        }
      own +
        row.values
          .filterValues { it.description.isBlank() || (it.url ?: row.url).isBlank() }
          .keys
          .map { "$key=$it" }
    }

  /** The number of attribute rows and of value rows. */
  val counts: Pair<Int, Int> get() = attributes.size to attributes.values.sumOf { it.values.size }

  companion object {
    private const val SEPARATOR = ":"
    private const val GLOBAL = "*"

    /** The table from its JSON; empty when the text is not a table. */
    fun parse(text: String): HtmlAttributeDocs {
      val root = runCatching { JsonReader(text).readDocument() }.getOrNull()
      val rows = (root?.member("attributes") as? JsonObject)?.members.orEmpty()
      return HtmlAttributeDocs(rows.mapValues { (_, entry) -> attributeOf(entry) })
    }

    private fun attributeOf(entry: JsonValue): HtmlAttribute {
      val values = (entry.member("values") as? JsonObject)?.members.orEmpty()
      return HtmlAttribute(
        entry.member("description").stringOrNull().orEmpty(),
        entry.member("url").stringOrNull().orEmpty(),
        values.mapValues { (_, value) ->
          HtmlValue(
            value.member("description").stringOrNull().orEmpty(),
            value.member("url").stringOrNull()
          )
        }
      )
    }
  }
}
