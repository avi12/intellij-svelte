package com.avi12.intellijsvelte.ui

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.ui.style.CursorKind
import com.avi12.intellijsvelte.ui.style.Cursors
import com.avi12.intellijsvelte.ui.style.Style
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import java.awt.Cursor

class CursorsTest {
  @Test
  fun `a component is an arrow unless its kind says otherwise`() {
    val arrows =
      listOf(
        Tag.PANEL,
        Tag.LABEL,
        Tag.BUTTON,
        Tag.CHECK_BOX,
        Tag.COMBO_BOX,
        Tag.PROGRESS_BAR,
        Tag.SCROLL_PANE
      )
    arrows.forEach { assertEquals(CursorKind.DEFAULT, Cursors.defaultOf(it), it) }
    assertEquals(CursorKind.POINTER, Cursors.defaultOf(Tag.LINK))
    listOf(Tag.TEXT_FIELD, Tag.PASSWORD_FIELD, Tag.NUMBER_FIELD, Tag.TEXT_AREA).forEach {
      assertEquals(CursorKind.TEXT, Cursors.defaultOf(it), it)
    }
  }

  @Test
  fun `a stylesheet value wins and auto gives the kind's own`() {
    assertEquals(CursorKind.POINTER, Cursors.resolve(Tag.BUTTON, Cursors.parse("pointer")))
    assertEquals(CursorKind.TEXT, Cursors.resolve(Tag.TEXT_FIELD, Cursors.parse("auto")))
    assertNull(Cursors.parse("nonsense"))
  }

  @Test
  fun `every css name maps to the closest awt cursor`() {
    assertEquals(Cursor.HAND_CURSOR, Cursors.parse("grab")?.awtType)
    assertEquals(Cursor.WAIT_CURSOR, Cursors.parse("progress")?.awtType)
    assertEquals(Cursor.MOVE_CURSOR, Cursors.parse("grabbing")?.awtType)
    assertEquals(Cursor.CROSSHAIR_CURSOR, Cursors.parse("crosshair")?.awtType)
  }

  @Test
  fun `the style object carries the cursor`() {
    assertEquals(CursorKind.POINTER, Style.parse(JsonReader("""{"cursor":"pointer"}""").readDocument()).cursor)
    assertNull(Style.parse(JsonReader("""{"cursor":"auto"}""").readDocument()).cursor)
  }
}
