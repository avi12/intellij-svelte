package com.avi12.intellijsvelte.themes

import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.awt.Color

class ThemeFilesTest {
  @Test
  fun `a theme file gives its keys with palette names resolved, and the wildcard apart`() {
    val json =
      """{"name":"Dusk","colors":{"accent":"#3574f0"},"ui":{"Button.arc":6,"ToolWindow.background":"accent","*":{"selectionBackground":"#ff0000"}}}"""
    val defaults = checkNotNull(themeDefaults(JsonReader(json).readDocument()))
    assertEquals("Dusk", defaults.name)
    assertEquals(mapOf("Button.arc" to 6, "ToolWindow.background" to Color(0x3574f0)), defaults.values)
    assertEquals(mapOf("selectionBackground" to Color(0xff0000)), defaults.everywhere)
  }

  @Test
  fun `a scheme file gives its colours and text attributes`() {
    val xml =
      """
      <scheme name="Dusk Dark" version="142" parent_scheme="Darcula">
        <colors><option name="CARET_COLOR" value="548af7"/></colors>
        <attributes>
          <option name="DEFAULT_KEYWORD"><value><option name="FOREGROUND" value="548af7"/><option name="FONT_TYPE" value="1"/></value></option>
        </attributes>
      </scheme>
      """.trimIndent()
    val scheme = checkNotNull(schemeFile(xml))
    assertEquals("Dusk Dark", scheme.name)
    assertEquals(mapOf("CARET_COLOR" to Color(0x548af7)), scheme.colors)
    assertEquals(SchemeAttribute(Color(0x548af7), null, 1), scheme.attributes["DEFAULT_KEYWORD"])
  }
}
