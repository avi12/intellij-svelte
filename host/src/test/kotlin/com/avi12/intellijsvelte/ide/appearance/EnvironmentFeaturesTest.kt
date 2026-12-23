package com.avi12.intellijsvelte.ide.appearance

import com.avi12.intellijsvelte.json.JsonWriter
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.awt.Dimension

class EnvironmentFeaturesTest {
  private val desktop =
    PlatformFacts(
      isSystemHighContrast = false,
      isHighContrastTheme = false,
      isMotionReduced = null,
      mouseButtons = 5,
      scale = 1.5,
      displayBitDepth = 32,
      locale = "en-US"
    )

  @Test
  fun `a desktop with a mouse answers hover, pointer and color`() {
    val features = EnvironmentFeatures.of(desktop)
    assertEquals("hover", features.hover)
    assertEquals("fine", features.pointer)
    assertEquals(8, features.colorBits)
    assertEquals(1.5, features.scale)
    assertEquals("no-preference", features.contrast)
    assertEquals("none", features.forcedColors)
  }

  @Test
  fun `a system contrast theme is more contrast and forced colors`() {
    val features = EnvironmentFeatures.of(desktop.copy(isSystemHighContrast = true))
    assertEquals("more", features.contrast)
    assertEquals("active", features.forcedColors)
  }

  @Test
  fun `a high contrast IDE theme is more contrast but not forced colors`() {
    val features = EnvironmentFeatures.of(desktop.copy(isSystemHighContrast = null, isHighContrastTheme = true))
    assertEquals("more", features.contrast)
    assertEquals("none", features.forcedColors)
  }

  @Test
  fun `what no platform api tells stays unknown`() {
    val features =
      EnvironmentFeatures.of(desktop.copy(isSystemHighContrast = null, mouseButtons = -1, displayBitDepth = -1))
    assertNull(features.reducedMotion)
    assertNull(features.reducedTransparency)
    assertNull(features.contrast)
    assertNull(features.hover)
    assertNull(features.pointer)
    assertNull(features.colorBits)
  }

  @Test
  fun `the system's animation switch answers reduced motion`() {
    assertEquals("reduce", EnvironmentFeatures.of(desktop.copy(isMotionReduced = true)).reducedMotion)
    assertEquals("no-preference", EnvironmentFeatures.of(desktop.copy(isMotionReduced = false)).reducedMotion)
  }

  @Test
  fun `a deep display has ten bits a channel`() {
    assertEquals(10, EnvironmentFeatures.of(desktop.copy(displayBitDepth = 30)).colorBits)
  }

  @Test
  fun `the wire carries every feature, null for the unknown ones`() {
    val facts = desktop.copy(mouseButtons = null, systemColors = mapOf("canvas" to "#f7f8fa"), fonts = FONTS)
    val text = JsonWriter.write(EnvironmentFeatures.of(facts).toJson())
    assertEquals(
      """{"reducedMotion":null,"contrast":"no-preference","reducedTransparency":null,"forcedColors":"none",""" +
        """"scale":1.5,"hover":null,"anyHover":null,"pointer":null,"anyPointer":null,"update":"fast",""" +
        """"scripting":"enabled","displayMode":"standalone","colorBits":8,"locale":"en-US",""" +
        """"systemColors":{"canvas":"#f7f8fa"},"fonts":{"Inter":{"exHeight":0.5,"zeroWidth":0.6,""" +
        """"capHeight":0.7,"ideographWidth":1,"lineHeight":1.2}},""" +
        """"invertedColors":null,"screenWidth":null,"screenHeight":null}""",
      text
    )
  }

  @Test
  fun `an inverted screen, reduced transparency and the screen's size are told where they are known`() {
    val facts =
      desktop.copy(isColorInverted = true, isTransparencyReduced = false, screen = Dimension(1920, 1080))
    val features = EnvironmentFeatures.of(facts)
    assertEquals("inverted", features.invertedColors)
    assertEquals("no-preference", features.reducedTransparency)
    val json = JsonWriter.write(features.toJson())
    assertTrue(json.contains("\"screenWidth\":1920,\"screenHeight\":1080"), json)
    assertNull(EnvironmentFeatures.of(desktop).invertedColors)
  }

  private companion object {
    val FONTS = mapOf("Inter" to FontMeasures(0.5, 0.6, 0.7, 1.0, 1.2))
  }
}
