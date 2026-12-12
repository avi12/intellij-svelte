package com.avi12.intellijsvelte.gutter

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.JsonString
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

class GutterMarkTest {
  private fun parse(json: String) = GutterMark.parse(JsonReader(json).readDocument())

  @Test
  fun `reads every part of a gutter icon and drops a menu entry without a function`() {
    val mark =
      parse(
        """{"icon":"AllIcons.General.Add","tooltip":"Add","label":"Add a row","alignment":"right","clickId":"7",
          "popup":{"html":"<icon src=\"0\">","images":["AllIcons.General.Web"]},
          "menu":[{"title":"Copy","clickId":"8"},{"title":"Broken"}]}"""
      )
    assertEquals(GutterAlignment.RIGHT, mark?.alignment)
    assertEquals("Add a row", mark?.accessibleName)
    assertEquals("7", mark?.clickId)
    assertEquals(GutterPopup("<icon src=\"0\">", listOf(JsonString("AllIcons.General.Web"))), mark?.popup)
    assertEquals(listOf("Copy"), mark?.menu?.map { it.title })
  }

  @Test
  fun `falls back to the left and the tooltip, and needs an icon`() {
    val mark = parse("""{"icon":"AllIcons.General.Add","tooltip":"Add","alignment":"sideways"}""")
    assertEquals(GutterAlignment.LEFT, mark?.alignment)
    assertEquals("Add", mark?.accessibleName)
    assertNull(parse("""{"tooltip":"Add"}"""))
  }
}
