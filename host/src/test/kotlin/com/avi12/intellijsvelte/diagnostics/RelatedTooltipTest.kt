package com.avi12.intellijsvelte.diagnostics

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

class RelatedTooltipTest {
  @Test
  fun `a problem with no related place keeps its plain tooltip`() {
    assertNull(relatedTooltip("m", emptyList()) { 0 })
  }

  @Test
  fun `each related place is a navigation link named by its file and line, escaped`() {
    val related =
      listOf(
        RelatedLocation("/p/a.txt", 12, 13, "first <here>"),
        RelatedLocation("/p/b.txt", 3, 4, "unknown line")
      )
    val tooltip = relatedTooltip("dup & co", related) { place -> 4.takeIf { place.path == "/p/a.txt" } }
    assertEquals(
      "<html>dup &amp; co" +
        "<br/><a href=\"#navigation//p/a.txt:12\">a.txt:5</a> first &lt;here&gt;" +
        "<br/><a href=\"#navigation//p/b.txt:3\">b.txt</a> unknown line</html>",
      tooltip
    )
  }
}
