package com.avi12.intellijsvelte.colors

import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import java.awt.Color

class DocumentColorTest {
  @Test
  fun `reads the colors inside the text and drops the rest`() {
    val json =
      """[{"start":0,"end":7,"color":"#ff8800"},{"start":8,"end":9,"color":"red"},{"start":9,"end":99,"color":"#000000"}]"""
    val colors = DocumentColor.parseAll(JsonReader(json).readDocument(), 20)
    assertEquals(listOf(DocumentColor(0, 7, Color(255, 136, 0))), colors)
  }

  @Test
  fun `a color is spelled as it is read, with its alpha only when it is not opaque`() {
    for (spelled in listOf("#0a0b0c", "#0a0b0c80")) {
      assertEquals(spelled, CssHex.parse(spelled)?.let(CssHex::format))
    }
    assertEquals("#010203", CssHex.parse("#010203FF")?.let(CssHex::format))
    assertNull(CssHex.parse("#12345"))
  }
}
