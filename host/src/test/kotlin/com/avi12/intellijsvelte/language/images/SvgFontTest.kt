package com.avi12.intellijsvelte.language.images

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class SvgFontTest {
  @Test
  fun `a root that names no font gets the ui font, never the renderer's serif`() {
    assertEquals(
      """<svg font-family="Inter, sans-serif" width="1"><text>A</text></svg>""",
      svgWithIdeFont("""<svg width="1"><text>A</text></svg>""", "Inter")
    )
  }

  @Test
  fun `the shared picture font's system-ui becomes the ui font`() {
    assertEquals(
      """<svg font-family="x"><text font-family="Inter, sans-serif">A</text></svg>""",
      svgWithIdeFont("""<svg font-family="x"><text font-family="system-ui, sans-serif">A</text></svg>""", "Inter")
    )
  }

  @Test
  fun `a font the picture names itself is kept`() {
    val own = """<svg font-family="Georgia"><text style="font-family: Courier">A</text></svg>"""
    assertEquals(own, svgWithIdeFont(own, "Inter"))
  }
}
