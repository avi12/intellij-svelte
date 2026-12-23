package com.avi12.intellijsvelte.ui.style.font

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

internal class FontFacesTest {
  private fun faces(vararg installed: String) = FontFaces { it in installed }

  @Test
  fun `a weight takes the nearest face the way CSS looks for it`() {
    val faces = faces("Inter Light", "Inter SemiBold", "Inter Black")
    assertEquals(FaceName("Inter", isBold = false), faces.find("Inter", 400, null))
    assertEquals(FaceName("Inter", isBold = false), faces.find("Inter", 500, null))
    assertEquals(FaceName("Inter Light", isBold = false), faces.find("Inter", 200, null))
    assertEquals(FaceName("Inter SemiBold", isBold = false), faces.find("Inter", 600, null))
    assertEquals(FaceName("Inter", isBold = true), faces.find("Inter", 700, null))
    assertEquals(FaceName("Inter Black", isBold = false), faces.find("Inter", 800, null))
  }

  @Test
  fun `no bold is drawn when the style forbids it`() {
    assertEquals(FaceName("Mono", isBold = false), faces().find("Mono", 700, null, canMakeBold = false))
    assertEquals(FaceName("Mono", isBold = true), faces("Mono Bold").find("Mono", 700, null, canMakeBold = false))
  }

  @Test
  fun `a width takes a family of its own`() {
    val faces = faces("Roboto Condensed", "Roboto Condensed Light")
    assertEquals(FaceName("Roboto Condensed", isBold = false), faces.find("Roboto", 400, 75.0))
    assertEquals(FaceName("Roboto Condensed Light", isBold = false), faces.find("Roboto", 300, 80.0))
    assertEquals(FaceName("Roboto", isBold = false), faces.find("Roboto", 400, 125.0))
  }
}
