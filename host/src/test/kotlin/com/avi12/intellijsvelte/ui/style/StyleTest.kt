package com.avi12.intellijsvelte.ui.style

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.ui.style.grid.TrackEntry
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class StyleTest {
  private fun parse(text: String) = Style.parse(JsonReader(text).readDocument())

  @Test
  fun `reads the object the app sends`() {
    val style =
      parse(
        """{"display":"flex","flexDirection":"column","flexGrow":2,"flexShrink":0,"rowGap":4,"columnGap":8,
          "gridColumns":["1fr","auto","2fr"],"alignItems":"center","justifyContent":"end",
          "paddingTop":1,"paddingRight":2,"paddingBottom":3,"paddingLeft":4,"marginTop":5,"width":120,
          "color":"#ff0000","backgroundColor":"#00ff0080","fontWeight":700,"fontSize":14,
          "fontStyle":"italic","fontFamily":"Consolas"}"""
      )
    assertEquals(Display.FLEX, style.display)
    assertEquals(Direction.COLUMN, style.direction)
    assertEquals(2.0, style.grow)
    assertEquals(0.0, style.shrink)
    assertEquals(4 to 8, style.rowGap to style.columnGap)
    assertEquals(
      listOf(1.0, null, 2.0),
      style.grid.columns.entries
        .map { (it as TrackEntry.One).track.share }
    )
    assertEquals(Align(AlignKeyword.CENTER), style.alignment.alignItems)
    assertEquals(Align(AlignKeyword.END), style.alignment.justifyContent)
    assertEquals(Edges(1, 2, 3, 4), style.padding)
    assertEquals(Edges(top = 5), style.margin)
    assertEquals(120, style.width)
    assertEquals(0xFFFF0000.toInt(), style.color)
    assertEquals(0x8000FF00.toInt(), style.backgroundColor)
    assertEquals(700, style.fontWeight)
    assertEquals(14, style.fontSize)
    assertEquals(true, style.isItalic)
    assertEquals("Consolas", style.fontFamily)
  }

  @Test
  fun `a removed attribute and an unknown value give the defaults`() {
    assertEquals(Style(), Style.parse(JsonNull))
    assertEquals(Display.BLOCK, parse("""{"display":"inline"}""").display)
    assertNull(parse("""{"color":"red"}""").color)
  }

  @Test
  fun `display none hides`() {
    assertTrue(parse("""{"display":"none"}""").isHidden)
  }

  @Test
  fun `reads a percent width, a minimum and a maximum, and align-self`() {
    val style = parse("""{"widthPercent":50,"minWidthPercent":10.5,"maxWidthPercent":100,"alignSelf":"center"}""")
    assertEquals(50.0, style.widthPercent)
    assertEquals(10.5, style.minWidthPercent)
    assertEquals(100.0, style.maxWidthPercent)
    assertEquals(Align(AlignKeyword.CENTER), style.alignment.alignSelf)
    assertTrue(style.hasSize)
    assertNull(parse("""{"alignSelf":"sideways"}""").alignment.alignSelf)
    assertNull(Style().alignment.alignSelf)
  }
}
