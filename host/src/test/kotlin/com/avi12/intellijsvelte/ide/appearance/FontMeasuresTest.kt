package com.avi12.intellijsvelte.ide.appearance

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.awt.Font

internal class FontMeasuresTest {
  private val measures = FontMeasures.of(Font(Font.SANS_SERIF, Font.PLAIN, SIZE))

  @Test
  fun `a small letter is lower than a capital, which is lower than a line`() {
    assertTrue(measures.exHeight in LOWEST_LETTER..measures.capHeight, "$measures")
    assertTrue(measures.capHeight < measures.lineHeight, "$measures")
    assertTrue(measures.zeroWidth in LOWEST_LETTER..1.0, "$measures")
  }

  @Test
  fun `the measures are shares, so the size of the font does not matter`() {
    assertEquals(measures, FontMeasures.of(Font(Font.SANS_SERIF, Font.PLAIN, SIZE * 2)))
  }

  private companion object {
    const val SIZE = 13
    const val LOWEST_LETTER = 0.3
  }
}
