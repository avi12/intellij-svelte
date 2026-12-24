package com.avi12.intellijsvelte.ui.style.box

import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class SvgPaintTest {
  private fun painted(
    json: String,
    svg: String
  ) = SvgPaint.parse(JsonReader(json).readDocument()).applyTo(svg, null)

  @Test
  fun `the root takes the style under its own`() {
    val json = """{"fill":"#ff0000","strokeMiterlimit":2}"""
    assertEquals(
      """<svg style="fill:#ff0000;stroke-miterlimit:2.0" width="4"><path/></svg>""",
      painted(json, """<svg width="4"><path/></svg>""")
    )
    assertEquals(
      """<?xml version="1.0"?><svg style='fill:#ff0000;stroke-miterlimit:2.0;fill:blue'/>""",
      painted(json, """<?xml version="1.0"?><svg style='fill:blue'/>""")
    )
  }

  @Test
  fun `a style that says nothing leaves the SVG as it is`() {
    assertEquals("<svg/>", painted("{}", "<svg/>"))
  }
}
