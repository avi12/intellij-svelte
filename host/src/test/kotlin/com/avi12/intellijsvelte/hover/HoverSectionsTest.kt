package com.avi12.intellijsvelte.hover

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class HoverSectionsTest {
  @Test
  fun `the sections of several providers are one popup, in provider order, under the first title`() {
    val merged = HoverSections.merge(listOf(HoverSection("red", "<b>spot</b>"), HoverSection("color", "<i>css</i>")))
    assertEquals(HoverSection("red", "<b>spot</b><hr/><i>css</i>"), merged)
  }

  @Test
  fun `no section is no popup`() {
    assertEquals(null, HoverSections.merge(emptyList()))
  }

  @Test
  fun `a page an earlier section links is linked once, and its row keeps the other links`() {
    val docs = link("a")
    val merged =
      HoverSections.merge(
        listOf(
          HoverSection("x", "<p>$docs</p>"),
          HoverSection("x", "<p>${link("b")} | $docs</p>"),
          HoverSection("x", "<p>$docs | ${link("c")}</p>"),
          HoverSection("x", "<p>${link("d")} | $docs | ${link("e")}</p>"),
          HoverSection("x", "<i>css</i><p>$docs</p>")
        )
      )
    val expected =
      listOf(
        "<p>$docs</p>",
        "<p>${link("b")}</p>",
        "<p>${link("c")}</p>",
        "<p>${link("d")} | ${link("e")}</p>",
        "<i>css</i>"
      )
    assertEquals(expected.joinToString("<hr/>"), merged?.html)
  }

  private fun link(name: String) = """<a href="https://$name.test">$name</a>"""
}
