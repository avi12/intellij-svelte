package com.avi12.intellijsvelte.language.images

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

private const val KEY0 = "https://intellij-svelte.invalid/image-0"
private const val KEY1 = "https://intellij-svelte.invalid/image-1"

class DataImagesTest {
  @Test
  fun `each data source becomes a key and the picture is returned beside the html`() {
    val html =
      """<p>a</p><img width="8" src="data:image/png;base64,AAAA"><img src='data:image/svg+xml;charset=utf-8,%3Csvg/%3E'>"""
    val extracted = DataImages.extract(html)
    assertEquals(
      """<p>a</p><img width="8" src="$KEY0"><img src='$KEY1'>""",
      extracted.html
    )
    assertEquals(
      listOf(
        DataImage(KEY0, "image/png", true, "AAAA"),
        DataImage(KEY1, "image/svg+xml", false, "%3Csvg/%3E")
      ),
      extracted.images
    )
  }

  @Test
  fun `other sources are left as they are`() {
    val html = """<img src="file:///C:/a.png"><a href="data:text/plain,x">x</a>"""
    assertEquals(ExtractedHtml(html, emptyList()), DataImages.extract(html))
  }
}
