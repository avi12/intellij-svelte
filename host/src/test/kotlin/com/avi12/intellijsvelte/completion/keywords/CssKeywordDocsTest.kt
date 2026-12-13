package com.avi12.intellijsvelte.completion.keywords

import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.intellij.codeInsight.lookup.LookupElementBuilder
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertSame
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.awt.GraphicsEnvironment
import java.nio.file.Files
import java.nio.file.Path

class CssKeywordDocsTest {
  private val text =
    CssKeywordDocsTest::class.java
      .getResource(
        "/intellij-svelte/css-keywords.json"
      )?.readText()
      .orEmpty()
  private val root = JsonReader(text).readDocument()

  @Test
  fun `every keyword value of the generated table has a page with a link`() {
    val properties = (root.member("properties") as JsonObject).members
    val pairs =
      properties.flatMap { (property, entry) ->
        (entry.member("values") as JsonObject).members.keys.map { property to it }
      }
    assertTrue(pairs.size > MIN_KEYWORDS, "the table has ${pairs.size} keywords")
    val missing = pairs.filter { (property, keyword) -> !hasLink(CssKeywordDocs.bundled.html(property, keyword)) }
    assertEquals(emptyList<Pair<String, String>>(), missing)
  }

  @Test
  fun `every keyword value has a real description and its link has the value's anchor when MDN has one`() {
    val properties = (root.member("properties") as JsonObject).members
    val bare =
      properties.flatMap { (property, entry) ->
        (entry.member("values") as JsonObject)
          .members
          .filter { (_, description) -> description.stringOrNull().orEmpty().isBlank() }
          .map { "$property: ${it.key}" }
      }
    assertEquals(emptyList<String>(), bare)
    assertTrue(CssKeywordDocs.bundled.html("display", "flex")?.contains("/display#flex") == true)
    assertTrue(CssKeywordDocs.bundled.html("border-top-style", "solid")?.contains("#solid") == true)
  }

  @Test
  fun `a named color page shows its hex and a swatch`() {
    val html = CssKeywordDocs.bundled.html("color", "rebeccapurple").orEmpty()
    assertTrue(html.contains("#663399") && html.contains("bgcolor=\"#663399\""))
  }

  @Test
  fun `every named color has a page with a link in any property`() {
    val names = root.member("colors").member("names").stringsOrEmpty()
    assertTrue(names.contains("rebeccapurple"))
    assertTrue(names.all { hasLink(CssKeywordDocs.bundled.html("border-color", it)) })
  }

  @Test
  fun `cursor move is described and an unknown word has no page`() {
    assertTrue(
      CssKeywordDocs.bundled
        .html("cursor", "move")
        .orEmpty()
        .contains("moved")
    )
    assertNull(CssKeywordDocs.bundled.html("cursor", "nonsense"))
  }

  @Test
  fun `the property comes from the declaration the caret is in`() {
    val css = "a:hover { color: red; cursor: mo"
    assertEquals("cursor", CssKeywordDocs.propertyBefore(css, css.length))
    assertEquals("color", CssKeywordDocs.propertyBefore(css, css.indexOf("red") + 1))
    assertNull(CssKeywordDocs.propertyBefore(css, css.indexOf("hover") + 2))
    assertNull(CssKeywordDocs.propertyBefore("a { b; }", "a { b".length))
  }

  @Test
  fun `the property comes from a style attribute or a style directive too`() {
    val attribute = "<div class=\"a\" style=\"color: red; cursor: mo"
    assertEquals("cursor", CssKeywordDocs.propertyBefore(attribute, attribute.length))
    val first = "<div style=\"cursor: "
    assertEquals("cursor", CssKeywordDocs.propertyBefore(first, first.length))
    val directive = "<div style:cursor=\"mo"
    assertEquals("cursor", CssKeywordDocs.propertyBefore(directive, directive.length))
    val other = "<div class=\"cursor: "
    assertNull(CssKeywordDocs.propertyBefore(other, other.length))
  }

  @Test
  fun `a table on disk is read again when the file changes and not before`(
    @TempDir folder: Path
  ) {
    val file = folder.resolve("css-keywords.json")

    fun table(description: String) =
      """{"properties":{"cursor":{"url":"https://x/cursor","values":{"move":"$description"}}},""" +
        """"colors":{"url":"https://x/color","names":[]}}"""
    Files.writeString(file, table("first words"))
    val disk = DiskTable()
    val before = disk.of(file)
    assertTrue(before.html("cursor", "move").orEmpty().contains("first words"))
    assertSame(before, disk.of(file))
    Files.writeString(file, table("second, longer words"))
    assertTrue(
      disk
        .of(file)
        .html("cursor", "move")
        .orEmpty()
        .contains("second, longer words")
    )
  }

  @Test
  fun `a keyword row leaves drawing and inserting to the IDE row it wraps`() {
    val row = LookupElementBuilder.create("move")
    val wrapper = KeywordLookupElement(row, KeywordPage("cursor: move", "<b>move</b>", "https://x", ""))
    assertEquals("move", wrapper.lookupString)
    assertSame(row, wrapper.delegate)
    // Insertion, rendering, matching and the lookup strings come from the decorator, which hands them to the row
    val overridden =
      KeywordLookupElement::class.java.declaredMethods
        .map { it.name }
        .toSet()
    assertTrue("handleInsert" !in overridden)
    assertEquals(setOf("getObject", "renderElement"), overridden)
  }

  @Test
  fun `keywords the browser data lists no values for come from the syntax`() {
    assertTrue(hasLink(CssKeywordDocs.bundled.html("border-top-style", "dashed")))
    assertTrue(hasLink(CssKeywordDocs.bundled.html("transition-timing-function", "ease-in-out")))
    assertTrue(hasLink(CssKeywordDocs.bundled.html("background-repeat", "no-repeat")))
  }

  @Test
  fun `global keywords, transparent, currentColor and system colors have a page in any property`() {
    val words = listOf("inherit", "initial", "unset", "revert", "revert-layer", "transparent", "currentColor", "Canvas")
    assertEquals(emptyList<String>(), words.filter { !hasLink(CssKeywordDocs.bundled.html("margin", it)) })
    assertTrue(hasLink(CssKeywordDocs.bundled.html("color", "currentcolor")))
  }

  @Test
  fun `an installed font in font-family has a page that names the family`() {
    val family = GraphicsEnvironment.getLocalGraphicsEnvironment().availableFontFamilyNames.first()
    val page = CssKeywordDocs.bundled.page("font-family", "\"$family\"")
    assertEquals(family, page?.fontFamily)
    assertTrue(hasLink(page?.html))
    assertNull(CssKeywordDocs.bundled.page("margin", family))
  }

  private fun hasLink(html: String?): Boolean = html.orEmpty().contains("<a href=\"https://")

  private companion object {
    const val MIN_KEYWORDS = 1000
  }
}
