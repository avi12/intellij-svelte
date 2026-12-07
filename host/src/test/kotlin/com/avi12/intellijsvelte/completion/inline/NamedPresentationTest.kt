package com.avi12.intellijsvelte.completion.inline

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import javax.swing.JLabel

class NamedPresentationTest {
  @Test
  fun `the hint shows the name it is given`() {
    val hint = namedPresentation("Tidy Imports").getTooltip(null)

    assertEquals("Tidy Imports", (hint as JLabel).text)
  }
}
