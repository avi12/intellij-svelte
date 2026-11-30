package com.avi12.intellijsvelte.decorations

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import java.awt.Color

class ColorExpressionTest {
  private val palette = mapOf("background" to Color(0, 0, 0), "accent" to Color(100, 200, 100))

  private fun resolve(
    text: String,
    isDark: Boolean = false
  ) = ColorExpression.parse(text).resolve(ColorContext(isDark) { palette[it] })

  @Test
  fun `a hex colour and a theme name resolve as they are`() {
    assertEquals(Color(255, 204, 0, 51), resolve("#ffcc0033"))
    assertEquals(Color(100, 200, 100), resolve("accent"))
    assertNull(resolve("nothing"))
  }

  @Test
  fun `light-dark takes the side of the theme, and follows it when the theme changes`() {
    val expression = ColorExpression.parse("light-dark(#ffffff, accent)")
    assertEquals(Color(255, 255, 255), expression.resolve(ColorContext(false) { palette[it] }))
    assertEquals(Color(100, 200, 100), expression.resolve(ColorContext(true) { palette[it] }))
  }

  @Test
  fun `color-mix pulls the first colour by its share toward the second`() {
    assertEquals(Color(10, 20, 10), resolve("color-mix(in srgb, accent 10%, background)"))
    assertEquals(Color(90, 180, 90), resolve("color-mix(in srgb, background, accent 90%)"))
    assertEquals(Color(50, 100, 50), resolve("color-mix(in srgb, accent, background)"))
  }

  @Test
  fun `mixes nest, and a mix of a name follows the background of the theme`() {
    val text = "color-mix(in srgb, accent 12%, light-dark(#ffffff, background))"
    assertEquals(Color(236, 248, 236), resolve(text))
    assertEquals(Color(12, 24, 12), resolve(text, isDark = true))
  }

  @Test
  fun `a malformed colour names what is accepted`() {
    val error = assertThrows(IllegalArgumentException::class.java) { ColorExpression.parse("light-dark(#fff)") }
    assertEquals(true, error.message.orEmpty().contains("color-mix(in srgb"))
    assertThrows(IllegalArgumentException::class.java) { ColorExpression.parse("color-mix(in hsl, a, b)") }
    assertThrows(IllegalArgumentException::class.java) { ColorExpression.parse("#fc0") }
  }
}
