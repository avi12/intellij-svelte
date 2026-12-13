package com.avi12.intellijsvelte.completion.html

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class HtmlAttributeDocsTest {
  private val table = HtmlAttributeTable.bundled

  @Test
  fun `no attribute or value row of the table lacks a description or a link`() {
    assertEquals(emptyList<String>(), table.incomplete())
  }

  @Test
  fun `the table is not empty`() {
    val (attributes, values) = table.counts
    assertTrue(attributes > 400, "attributes: $attributes")
    assertTrue(values > 500, "values: $values")
  }

  @Test
  fun `a value row has its description, the link and the same layout as a name row`() {
    val value = requireNotNull(table.value("button", "type", "button"))
    val name = requireNotNull(table.attribute("button", "type"))
    assertEquals("The button has no default behavior.", value.description)
    assertTrue(value.html.startsWith("<b>type: button</b><p>"))
    assertTrue(value.html.contains("<a href=\"https://developer.mozilla.org/"))
    assertTrue(name.html.endsWith(name.link) && value.html.endsWith(value.link))
  }

  @Test
  fun `an input type links the page of its own`() {
    val page = requireNotNull(table.value("input", "type", "checkbox"))
    assertEquals("https://developer.mozilla.org/docs/Web/HTML/Reference/Elements/input/checkbox", page.url)
  }

  @Test
  fun `a global attribute is found on any standard element`() {
    requireNotNull(table.attribute("div", "hidden"))
    assertNull(table.attribute("div", "no-such-attribute"))
  }

  @Test
  fun `only a standard lowercase element is covered`() {
    assertTrue(table.covers("button"))
    assertFalse(table.covers("Button"))
    assertFalse(table.covers("my-element"))
    assertFalse(table.covers("Foo.Bar"))
  }

  @Test
  fun `the position of the caret in a tag is found`() {
    val name = "<button type=\"button\" di"
    assertEquals(HtmlAttributePosition("button", null), HtmlAttributePosition.of(name, name.length))
    val value = "<button type=\"bu"
    assertEquals(HtmlAttributePosition("button", "type"), HtmlAttributePosition.of(value, value.length))
    val empty = "<input type="
    assertEquals(HtmlAttributePosition("input", "type"), HtmlAttributePosition.of(empty, empty.length))
    assertNull(HtmlAttributePosition.of("<p>text", 7))
  }

  @Test
  fun `a row of an IDE completion gets a page with a description and a link`() {
    val row = requireNotNull(HtmlPageRow.of(HtmlAttributePosition("img", "loading"), "lazy"))
    assertTrue(row.html.contains("<p>"))
    assertTrue(row.html.contains("href="))
    assertNull(HtmlPageRow.of(HtmlAttributePosition("img", "loading"), "nonsense"))
  }
}
