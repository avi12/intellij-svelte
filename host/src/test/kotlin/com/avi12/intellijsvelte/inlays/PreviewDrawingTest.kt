package com.avi12.intellijsvelte.inlays

import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class PreviewDrawingTest {
  private fun parse(json: String) = PreviewDrawing.parse(JsonReader(json).readDocument(), 10)

  @Test
  fun `an attachment goes before or after its range, and a hover also covers the range`() {
    val drawing =
      parse(
        """[{"start":2,"end":5,"placement":"before","text":"a","hover":"h"},
          {"start":2,"end":5,"placement":"after","text":"b","fontFamily":"Mono"},
          {"start":2,"end":5,"placement":"lineEnd","text":"c"}]"""
      )
    assertEquals(listOf(2, 5, 5), drawing.inlays.map { it.offset })
    assertEquals(
      listOf(InlayPlacement.INLINE, InlayPlacement.INLINE, InlayPlacement.LINE_END),
      drawing.inlays.map { it.placement }
    )
    assertEquals("h", drawing.inlays.first().tooltip)
    assertEquals("Mono", drawing.inlays[1].fontFamily)
    assertEquals(listOf(PreviewRange(2, 5, null, "h")), drawing.ranges)
  }

  @Test
  fun `a range placement draws no attachment, and a range outside the text is dropped`() {
    val drawing =
      parse(
        """[{"start":0,"end":1,"placement":"range","text":"x","hover":"h"},
          {"start":4,"end":11,"placement":"before","text":"y"}]"""
      )
    assertEquals(emptyList<InlayItem>(), drawing.inlays)
    assertEquals(listOf(PreviewRange(0, 1, null, "h")), drawing.ranges)
  }
}
