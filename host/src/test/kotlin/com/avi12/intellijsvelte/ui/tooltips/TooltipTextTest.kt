package com.avi12.intellijsvelte.ui.tooltips

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class TooltipTextTest {
  @Test
  fun `a long tooltip wraps at the width and keeps its characters`() {
    assertEquals(
      "<html><div width=\"200\">a &lt;b&gt; &amp; c<br>d</div></html>",
      wrappedTooltip("a <b> & c\nd", 200)
    )
  }
}
