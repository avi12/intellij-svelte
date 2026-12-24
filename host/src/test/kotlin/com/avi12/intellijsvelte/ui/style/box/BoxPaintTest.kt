package com.avi12.intellijsvelte.ui.style.box

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.effects.BackgroundImage
import com.avi12.intellijsvelte.ui.style.effects.ColorStop
import com.avi12.intellijsvelte.ui.style.effects.Measure
import com.avi12.intellijsvelte.ui.style.effects.StopLine
import com.avi12.intellijsvelte.ui.style.effects.TileRule
import com.avi12.intellijsvelte.ui.style.effects.Tiling
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

private const val BLACK = 0xFF000000.toInt()
private const val WHITE = 0xFFFFFFFF.toInt()

class BoxPaintTest {
  private fun box(text: String) = Style.parse(JsonReader(text).readDocument()).effects.box

  @Test
  fun `a style says nothing of a box it does not name`() {
    assertEquals(BoxPaint(), box("{}"))
    assertFalse(box("{}").borders.isAsked)
  }

  @Test
  fun `a side takes from the whole box what it does not say itself`() {
    val borders =
      box(
        """{"borderWidth":2,"borderStyle":"dashed","borderColor":"#ff0000","borderLeftStyle":"none"}"""
      ).borders
    assertEquals(BorderLine(2.0, LineStyle.DASHED, BoxColor(0xFFFF0000.toInt())), borders.top)
    assertFalse(borders.left.isDrawn)
    assertEquals(3.0, box("""{"borderStyle":"solid"}""").borders.top.width, "a style alone is of medium width")
    assertTrue(box("""{"borderWidth":0}""").borders.isAsked)
  }

  @Test
  fun `a length can be a calculation`() {
    val corner =
      box(
        """{"borderTopLeftRadius":{"x":"calc(50% + 2px)","y":{"amount":4,"isShare":false}}}"""
      ).corners.topLeft
    assertEquals(22.0, corner.x.of(40.0, 1.0))
    assertEquals(4.0, corner.y.of(40.0, 1.0))
  }

  @Test
  fun `an unknown word falls back and an unknown shape is none`() {
    val box = box("""{"mixBlendMode":"glow","borderStyle":"wavy","clipPath":{"shape":{"kind":"star"}}}""")
    assertEquals(BlendMode.NORMAL, box.blend)
    assertNull(box.clipPath)
  }

  @Test
  fun `two words tile the two directions`() {
    assertEquals(Tiling(TileRule.ROUND, TileRule.SPACE), Tiling.of("round space"))
    assertEquals(Tiling(TileRule.REPEAT, TileRule.ONCE), Tiling.of("repeat-x"))
    assertEquals(Tiling(), Tiling.of(null))
  }

  @Test
  fun `a hint moves the middle color and a ramp replaces the straight way`() {
    val hint = ColorStop(null, Measure(0.25, isShare = true), isHint = true)
    val line = StopLine.of(listOf(ColorStop(BLACK, null), hint, ColorStop(WHITE, null)), 100.0, 1.0)
    val middle = line.positions.indexOfFirst { it >= 0.25 }
    assertEquals(128.0, (line.colors[middle] and 0xFF).toDouble(), 6.0)
    val ramp = StopLine.of(listOf(ColorStop(BLACK, null, listOf(WHITE)), ColorStop(BLACK, null)), 100.0, 1.0)
    assertEquals(listOf(0.0, 0.5, 1.0), ramp.positions)
    assertEquals(WHITE, ramp.colors[1])
  }

  @Test
  fun `a choice has enough pixels for the screen`() {
    val plain = BackgroundImage.Plain(0)
    val choice =
      BackgroundImage.Choice(
        listOf(1.0, 2.0, 3.0).map { BackgroundImage.Choice.Option(plain, it) }
      )
    assertEquals(2.0, choice.pick(1.5)?.density)
    assertEquals(3.0, choice.pick(4.0)?.density)
  }
}
