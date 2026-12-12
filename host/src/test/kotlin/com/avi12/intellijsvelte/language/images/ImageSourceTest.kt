package com.avi12.intellijsvelte.language.images

import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

class ImageSourceTest {
  private fun read(json: String) = ImageSource.of(JsonReader(json).readDocument())

  @Test
  fun `a vector and a raster picture are read as before`() {
    assertEquals(ImageSource.Svg("<svg/>"), read("""{"svg":"<svg/>"}"""))
    assertEquals(ImageSource.Png("AAAA"), read("""{"png":"AAAA"}"""))
  }

  @Test
  fun `a glyph is one code point of a font with an optional color and size`() {
    val typeset = ImageSource.Typeset("Segoe Fluent Icons", null, "#ff0000", 14f)
    assertEquals(
      ImageSource.Text("", typeset),
      read("""{"glyph":{"fontFamily":"Segoe Fluent Icons","codePoint":59136,"color":"#ff0000","size":14}}""")
    )
    assertEquals(
      ImageSource.Text("😀", ImageSource.Typeset("Emoji", null, null, null)),
      read("""{"glyph":{"fontFamily":"Emoji","codePoint":128512}}""")
    )
  }

  @Test
  fun `a text picture names the text and its font`() {
    assertEquals(
      ImageSource.Text("4.5:1", ImageSource.Typeset("Inter", null, null, null)),
      read("""{"text":"4.5:1","fontFamily":"Inter"}""")
    )
  }

  @Test
  fun `a glyph without a font or with an impossible code point is no picture`() {
    assertNull(read("""{"glyph":{"codePoint":59136}}"""))
    assertNull(read("""{"glyph":{"fontFamily":"X","codePoint":1114112}}"""))
    assertNull(read("""{"text":"","fontFamily":"X"}"""))
  }

  @Test
  fun `weight, style and decoration are read from a text picture`() {
    val typeset =
      ImageSource.Typeset(
        "Inter",
        null,
        null,
        null,
        700,
        ImageSource.FontSlant.ITALIC,
        ImageSource.TextLine.LINE_THROUGH
      )
    val json = """{"text":"A","fontFamily":"Inter","fontWeight":700,"fontStyle":"italic","""
    assertEquals(ImageSource.Text("A", typeset), read("""$json"textDecoration":"line-through"}"""))
  }
}
