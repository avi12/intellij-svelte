package com.avi12.intellijsvelte.ui.style

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.ui.style.cursor.CursorKind
import com.avi12.intellijsvelte.ui.style.cursor.CursorPicture
import com.avi12.intellijsvelte.ui.style.length.Length
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

class InteractionTest {
  private fun parse(json: String) = Style.parse(JsonReader(json).readDocument())

  @Test
  fun `a style that says nothing leaves everything to the platform`() {
    assertEquals(Interaction(), parse("{}").interaction)
  }

  @Test
  fun `a word of a newer engine falls back`() {
    val style = parse("""{"cursor":"laser","pointerEvents":"maybe","resize":"spiral","touchAction":["warp"]}""")
    assertNull(style.cursor)
    assertEquals(Interaction(scroll = ScrollStyle(touch = emptySet())), style.interaction)
  }

  @Test
  fun `a cursor is its pictures, then its keyword`() {
    val style = parse("""{"cursor":[{"uri":"data:a","x":4,"y":2},{"uri":"data:b"},"zoom-in"]}""")
    assertEquals(CursorKind.ZOOM_IN, style.cursor)
    assertEquals(
      listOf(CursorPicture("data:a", 4.0, 2.0), CursorPicture("data:b")),
      style.interaction.cursorPictures
    )
  }

  @Test
  fun `scrolling is read with its margins, its paddings and its edges`() {
    val scroll =
      parse(
        """{"scrollMarginTop":4,"scrollPaddingTop":"25%","scrollPaddingLeft":6,"scrollSnapType":["y","mandatory"],
        "scrollSnapAlign":["center","none"],"overscrollY":"contain","scrollBehavior":"smooth"}"""
      ).interaction.scroll
    assertEquals(Edges(top = 4), scroll.margin)
    assertEquals(Length.Linear(0.0, percent = 25.0), scroll.padding.top)
    assertEquals(Length.Linear(6.0), scroll.padding.left)
    assertEquals(SnapType(isAcross = false, isDown = true, isMandatory = true), scroll.snapType)
    assertEquals(SnapEdge.CENTER to null, scroll.snapDown to scroll.snapAcross)
    assertEquals(true to true, scroll.isContainedDown to scroll.isSmooth)
  }
}
