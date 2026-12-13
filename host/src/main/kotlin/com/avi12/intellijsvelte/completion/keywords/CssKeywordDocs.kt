package com.avi12.intellijsvelte.completion.keywords

import com.avi12.intellijsvelte.dev.resources.DevResources
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import java.awt.GraphicsEnvironment

/** A property's MDN page and the descriptions of its keywords, by keyword (empty when the data has none). */
internal data class CssProperty(
  val url: String,
  val values: Map<String, String>
)

/** A description with the MDN page it links. */
internal data class CssPage(
  val description: String,
  val url: String
)

/**
 * The page of every CSS keyword value, from the table `bun run gen:css-keywords` writes (the browser CSS data of
 * VS Code's web custom data, the keywords of mdn-data's syntaxes, its named and system colours, and the global
 * keywords), so each row of a CSS value completion is documented.
 */
internal class CssKeywordDocs(
  private val properties: Map<String, CssProperty>,
  private val colorUrl: String,
  private val colors: Set<String>,
  private val generic: Map<String, CssPage> = emptyMap(),
  private val fonts: Set<String> = emptySet()
) {
  /** The page of [keyword] as a value of [property], with its link; null when neither table knows it. */
  fun html(
    property: String,
    keyword: String
  ): String? = page(property, keyword)?.html

  /** The page of [keyword] as a value of [property] in parts; null when neither table knows it. */
  fun page(
    property: String,
    keyword: String
  ): KeywordPage? {
    val known = properties[property]
    val description = known?.values?.get(keyword)
    val isDescribed = known != null && description != null
    if (isDescribed) {
      return pageOf("$property: $keyword", description.ifEmpty { "A keyword value of $property." }, known.url)
    }
    val word = generic[keyword.lowercase()]
    word?.let { return pageOf("$property: $keyword", it.description, it.url) }
    val isColor = keyword.lowercase() in colors
    if (isColor) {
      return pageOf("$property: $keyword", "The named color $keyword.", colorUrl)
    }
    val family = installedFont(property, keyword) ?: return null
    return pageOf("$property: $family", "The font family $family, installed on this machine.", FONT_URL)
      .copy(fontFamily = family)
  }

  private fun installedFont(
    property: String,
    keyword: String
  ): String? {
    if (property !in FONT_PROPERTIES) {
      return null
    }
    val name = keyword.trim().trim('"', '\'')
    return name.takeIf { it.lowercase() in fonts }
  }

  /** Whether a value completion of [property] can have keyword pages. */
  fun covers(property: String): Boolean = property in properties || colors.isNotEmpty()

  companion object {
    private const val RESOURCE = "/intellij-svelte/css-keywords.json"
    private const val LINK_LABEL = "MDN Reference"
    private const val FONT_URL = "https://developer.mozilla.org/docs/Web/CSS/font-family"
    private val FONT_PROPERTIES = setOf("font-family", "font")

    private val installedFonts: Set<String> by lazy {
      GraphicsEnvironment
        .getLocalGraphicsEnvironment()
        .availableFontFamilyNames
        .map { it.lowercase() }
        .toSet()
    }

    // The property whose value the caret is in: the last `name:` after a `{`, `;` or the opening quote of a `style`
    // attribute, with no `;`, `{` or `}` since; or the value of a `style:name="` directive
    private val PROPERTY_BEFORE =
      Regex(
        """(?:[;{}]|\bstyle\s*=\s*["'])\s*(-?[A-Za-z][\w-]*)\s*:[^;{}]*$|\bstyle:(-?[A-Za-z][\w-]*)\s*=\s*["'{][^;{}"']*$"""
      )

    private val packaged: CssKeywordDocs by lazy { parse(readResource().orEmpty()) }
    private val onDisk = DiskTable()

    /** The table: in a development run the file on disk, read again when it changes, else the one in the jar. */
    val bundled: CssKeywordDocs get() = DevResources.file(RESOURCE)?.let(onDisk::of) ?: packaged

    private fun readResource(): String? = CssKeywordDocs::class.java.getResource(RESOURCE)?.readText()

    /** The table from its JSON; empty when the text is not a table. */
    fun parse(text: String): CssKeywordDocs {
      val root = runCatching { JsonReader(text).readDocument() }.getOrNull()
      val properties =
        (root?.member("properties") as? JsonObject)?.members.orEmpty().mapValues { (name, entry) ->
          val values = (entry.member("values") as? JsonObject)?.members.orEmpty()
          CssProperty(
            entry.member("url").stringOrNull() ?: "https://developer.mozilla.org/docs/Web/CSS/$name",
            values.mapValues { it.value.stringOrNull().orEmpty() }
          )
        }
      val colors = root?.member("colors")
      val generic = pagesOf(root?.member("globals")) + pagesOf(colors?.member("extras"))
      return CssKeywordDocs(
        properties,
        colors?.member("url")?.stringOrNull().orEmpty(),
        colors
          ?.member("names")
          ?.stringsOrEmpty()
          .orEmpty()
          .toSet(),
        generic,
        installedFonts
      )
    }

    private fun pagesOf(node: JsonValue?): Map<String, CssPage> =
      (node as? JsonObject)?.members.orEmpty().entries.associate { (word, entry) ->
        word.lowercase() to
          CssPage(entry.member("description").stringOrNull().orEmpty(), entry.member("url").stringOrNull().orEmpty())
      }

    /** The CSS property whose value [offset] is in, from the text before it; null outside a declaration's value. */
    fun propertyBefore(
      text: String,
      offset: Int
    ): String? {
      val start = (offset - LOOK_BEHIND).coerceAtLeast(0)
      val before = text.substring(start, offset.coerceIn(start, text.length))
      val groups = PROPERTY_BEFORE.find(before)?.groupValues ?: return null
      return groups.drop(1).firstOrNull { it.isNotEmpty() }?.lowercase()
    }

    private const val LOOK_BEHIND = 400

    private fun pageOf(
      title: String,
      description: String,
      url: String
    ): KeywordPage {
      val link = "<p><a href=\"${escape(url)}\">$LINK_LABEL</a></p>"
      return KeywordPage(title, "<b>${escape(title)}</b><p>${escape(description)}</p>$link", url, link)
    }

    private fun escape(text: String): String =
      text
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace("\"", "&quot;")
  }
}
