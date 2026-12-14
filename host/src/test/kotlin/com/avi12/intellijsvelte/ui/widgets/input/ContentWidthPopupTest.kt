package com.avi12.intellijsvelte.ui.widgets.input

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class ContentWidthPopupTest {
  @Test
  fun `a list wider than its box takes its widest row`() {
    assertEquals(160, popupWidth(boxWidth = 124, contentWidth = 160))
  }

  @Test
  fun `a list narrower than its box keeps the box's width`() {
    assertEquals(124, popupWidth(boxWidth = 124, contentWidth = 80))
  }
}
