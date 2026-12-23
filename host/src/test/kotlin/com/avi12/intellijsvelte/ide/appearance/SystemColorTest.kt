package com.avi12.intellijsvelte.ide.appearance

import com.avi12.intellijsvelte.ui.OnUiThread
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith

@ExtendWith(OnUiThread::class)
internal class SystemColorTest {
  @Test
  fun `every system color is a hex color under its CSS name`() {
    val colors = SystemColor.inTheme()
    assertTrue(colors.keys.containsAll(listOf("canvas", "canvastext", "accentcolor", "linktext", "graytext")))
    assertEquals(emptyList<String>(), colors.values.filterNot(HEX::matches))
  }

  private companion object {
    val HEX = Regex("#[0-9a-f]{6}([0-9a-f]{2})?")
  }
}
