package com.avi12.intellijsvelte.decorations

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.awt.Color

class ColorReportTest {
  private val outcome =
    ColorOutcome(
      expression = "color-mix(in srgb, accent 14%, background)",
      color = Color(30, 39, 58),
      isDark = true,
      schemeName = "Islands Dark",
      background = Color(25, 26, 28),
      accent = Color(53, 116, 240)
    )

  @Test
  fun `the line names the colour, the look and the colours it was made from`() {
    assertEquals(
      "highlight colour color-mix(in srgb, accent 14%, background) -> #1e273a " +
        "(dark=true, scheme=Islands Dark, background=#191a1c, accent=#3574f0)",
      outcome.line()
    )
  }

  @Test
  fun `a switch of theme is a new look, so it is reported again`() {
    assertEquals(false, outcome.key == outcome.copy(isDark = false).key)
    assertEquals(true, outcome.key == outcome.copy(color = null).key)
  }
}
