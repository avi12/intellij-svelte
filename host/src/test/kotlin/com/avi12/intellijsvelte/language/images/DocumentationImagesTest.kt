package com.avi12.intellijsvelte.language.images

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class DocumentationImagesTest {
  @Test
  fun `a base64 picture stays in the html for the popup to read`() {
    val html = """<p>x</p><img src="data:image/svg+xml;base64,PHN2Zy8+" alt="move">"""
    assertEquals(html, DocumentationImages.inline(html))
  }

  @Test
  fun `a url-encoded picture becomes base64`() {
    val html = """<img src='data:image/svg+xml;charset=utf-8,%3Csvg/%3E'>"""
    assertEquals("""<img src='data:image/svg+xml;charset=utf-8;base64,PHN2Zy8+'>""", DocumentationImages.inline(html))
  }

  @Test
  fun `other sources are left as they are`() {
    val html = """<img src="file:///C:/a.png"><a href="data:text/plain,x">x</a>"""
    assertEquals(html, DocumentationImages.inline(html))
  }
}
