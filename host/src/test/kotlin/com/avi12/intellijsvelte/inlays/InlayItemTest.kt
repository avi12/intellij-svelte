package com.avi12.intellijsvelte.inlays

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.language.images.ImageSource
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class InlayItemTest {
  private fun parse(json: String) = InlayItem.parseAll(JsonReader(json).readDocument(), 10)

  @Test
  fun `reads a picture with its size, tooltip and click target`() {
    val json =
      """[{"offset":3,"image":{"svg":"<svg/>"},"width":12,"height":8.5,"tooltip":"t",
        "onClickOpen":{"path":"/a.md","line":4}}]"""
    assertEquals(
      listOf(InlayItem(3, ImageSource.Svg("<svg/>"), 12f, 8.5f, "t", OpenTarget("/a.md", 4))),
      parse(json)
    )
  }

  @Test
  fun `sizes default to sixteen and are capped`() {
    val json = """[{"offset":0,"image":{"png":"AAAA"},"width":-1,"height":9999}]"""
    assertEquals(listOf(InlayItem(0, ImageSource.Png("AAAA"), 16f, 512f, null, null)), parse(json))
  }

  @Test
  fun `a picture outside the text or with no image is dropped`() {
    assertEquals(
      emptyList<InlayItem>(),
      parse("""[{"offset":11,"image":{"svg":"<svg/>"}},{"offset":1,"image":{}},{"offset":1}]""")
    )
  }
}
