package com.avi12.intellijsvelte.ui.widgets.canvas

import com.avi12.intellijsvelte.ui.widgets.canvas.paint.PaintState
import com.avi12.intellijsvelte.ui.widgets.canvas.paint.TextAlign
import com.avi12.intellijsvelte.ui.widgets.canvas.paint.TextBaseline
import com.avi12.intellijsvelte.ui.widgets.canvas.paint.TextStyle
import com.avi12.intellijsvelte.ui.widgets.canvas.paint.measureText
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

private const val ROUNDING = 0.5f

class TextTest {
  @Test
  fun `metrics follow the alignment, the direction and the letter spacing`() {
    val plain = measureText("abc", PaintState())
    val centered = measureText("abc", PaintState(textAlign = TextAlign.CENTER))
    assertEquals(plain.getValue("width") / 2, centered.getValue("actualBoundingBoxLeft"), 2f)
    val spaced = measureText("abc", PaintState(textStyle = TextStyle(letterSpacing = 4f)))
    assertEquals(plain.getValue("width") + 12f, spaced.getValue("width"), 1f)
    val rightToLeft = measureText("abc", PaintState(textStyle = TextStyle(isRightToLeft = true)))
    assertEquals(plain.getValue("width"), rightToLeft.getValue("actualBoundingBoxLeft"), 2f)
    val topped = measureText("abc", PaintState(textBaseline = TextBaseline.TOP))
    assertEquals(0f, topped.getValue("fontBoundingBoxAscent"), 2f + ROUNDING)
  }
}
