package com.avi12.intellijsvelte.language.images

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.util.Base64

class DocumentationImagesTest {
  private val family = { "Inter" }

  private fun base64(text: String) = Base64.getEncoder().encodeToString(text.toByteArray())

  @Test
  fun `a base64 picture stays in the html for the popup to read`() {
    val html = """<p>x</p><img src="data:image/png;base64,iVBORw0K" alt="move">"""
    assertEquals(html, DocumentationImages.inline(html, family))
  }

  @Test
  fun `a base64 svg gets the ui font for its words`() {
    val html = """<img src="data:image/svg+xml;base64,${base64("<svg/>")}">"""
    val typeset = base64("""<svg font-family="Inter, sans-serif"/>""")
    assertEquals("""<img src="data:image/svg+xml;base64,$typeset">""", DocumentationImages.inline(html, family))
  }

  @Test
  fun `a url-encoded picture becomes base64`() {
    val html = """<img src='data:image/svg+xml;charset=utf-8,%3Csvg/%3E'>"""
    val typeset = base64("""<svg font-family="Inter, sans-serif"/>""")
    val expected = """<img src='data:image/svg+xml;charset=utf-8;base64,$typeset'>"""
    assertEquals(expected, DocumentationImages.inline(html, family))
  }

  @Test
  fun `other sources are left as they are`() {
    val html = """<img src="file:///C:/a.png"><a href="data:text/plain,x">x</a>"""
    assertEquals(html, DocumentationImages.inline(html, family))
  }
}
