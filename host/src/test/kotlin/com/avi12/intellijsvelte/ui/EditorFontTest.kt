package com.avi12.intellijsvelte.ui

import com.avi12.intellijsvelte.ui.style.EditorFont
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import java.awt.Font

class EditorFontTest {
  @Test
  fun `takes the editor's font for monospace`() {
    assertEquals("JetBrains Mono", EditorFont.familyOf(Font.MONOSPACED) { "JetBrains Mono" })
  }

  @Test
  fun `leaves any other family, and none, as asked`() {
    assertEquals("Georgia", EditorFont.familyOf("Georgia") { "JetBrains Mono" })
    assertNull(EditorFont.familyOf(null) { "JetBrains Mono" })
  }
}
