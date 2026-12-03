package com.avi12.intellijsvelte.ui.widgets.input

import com.intellij.util.ui.UIUtil
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.awt.Font

class UiFontTextAreaTest {
  @Test
  fun `takes the font of the ide's labels`() {
    assertEquals(UIUtil.getLabelFont(), UiFontTextArea().font)
  }

  @Test
  fun `keeps a font a style asked for across a theme change`() {
    val area = UiFontTextArea()
    val styled = Font(Font.MONOSPACED, Font.PLAIN, 12)
    area.font = styled
    area.updateUI()
    assertEquals(styled, area.font)
  }
}
