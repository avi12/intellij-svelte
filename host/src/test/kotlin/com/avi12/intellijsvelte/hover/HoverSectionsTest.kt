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
}
