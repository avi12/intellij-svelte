package com.avi12.intellijsvelte.ui.widgets

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

class OverflowTooltipLabelTest {
  private val label = OverflowTooltipLabel().apply { text = "Reading app/src/core/link/signed-in-browser.ts" }

  @Test
  fun `a label with room for its text has no tooltip`() {
    label.size = label.preferredSize
    assertNull(label.getToolTipText(null))
  }

  @Test
  fun `a label cut short offers its whole text`() {
    label.size = label.preferredSize.apply { width /= 2 }
    assertEquals(label.text, label.getToolTipText(null))
  }

  @Test
  fun `a tooltip of its own wins`() {
    label.toolTipText = "the app's words"
    label.size = label.preferredSize.apply { width /= 2 }
    assertEquals("the app's words", label.getToolTipText(null))
  }
}
