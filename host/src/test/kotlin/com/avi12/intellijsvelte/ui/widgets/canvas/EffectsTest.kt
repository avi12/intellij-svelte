package com.avi12.intellijsvelte.ui.widgets.canvas

import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.ui.widgets.canvas.commands.CanvasOp
import com.avi12.intellijsvelte.ui.widgets.canvas.commands.CommandReader
import com.avi12.intellijsvelte.ui.widgets.canvas.effects.ColorMatrix
import com.avi12.intellijsvelte.ui.widgets.canvas.effects.EffectCache
import com.avi12.intellijsvelte.ui.widgets.canvas.effects.EffectKey
import com.avi12.intellijsvelte.ui.widgets.canvas.effects.EffectResult
import com.avi12.intellijsvelte.ui.widgets.canvas.effects.Pixels
import com.avi12.intellijsvelte.ui.widgets.canvas.effects.blur
import com.avi12.intellijsvelte.ui.widgets.canvas.paint.Context2d
import com.avi12.intellijsvelte.ui.widgets.canvas.surface.CanvasRaster
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.awt.image.BufferedImage

private const val RED = 0xFF0000FFL
private const val BLUE = 0x0000FFFFL
private const val OPAQUE_RED = 0xFFFF0000.toInt()
private const val OPAQUE_BLUE = 0xFF0000FF.toInt()
private const val WHITE = -1
private const val SIDE = 200
private const val GRAYSCALE = 3

class EffectsTest {
  private fun batch(vararg commands: Any): CommandReader =
    CommandReader(
      commands.map<Any, JsonValue> {
        when (it) {
          is CanvasOp -> JsonNumber(it.ordinal.toDouble())
          is Number -> JsonNumber(it.toDouble())
          else -> error("Not a command value: $it")
        }
      }
    )

  @Test
  fun `a blur spreads the same light over more pixels, in parallel too`() {
    val pixels = Pixels(IntArray(SIDE * SIDE), SIDE, SIDE)
    for (line in 90 until 110) {
      pixels.data.fill(WHITE, line * SIDE + 90, line * SIDE + 110)
    }
    val total = { pixels.data.sumOf { (it ushr 24).toLong() } }
    val before = total()
    blur(pixels, 4.0, IntArray(pixels.data.size))
    val middle = pixels.data[100 * SIDE + 100] ushr 24
    assertTrue(middle in 200..255)
    assertTrue((pixels.data[100 * SIDE + 86] ushr 24) in 1..127)
    assertTrue(total() in before * 95 / 100..before * 105 / 100)
  }

  @Test
  fun `a shadow falls beside the shape, and a filter changes its colors`() {
    val raster = CanvasRaster(40, 40)
    val context = Context2d(raster)
    context.run(
      batch(
        CanvasOp.SHADOW,
        BLUE,
        0,
        10,
        0,
        CanvasOp.FILL_COLOR,
        RED,
        CanvasOp.FILL_RECT,
        5,
        5,
        5,
        5
      )
    )
    assertEquals(OPAQUE_RED, raster.ensure().getRGB(7, 7))
    assertEquals(OPAQUE_BLUE, raster.ensure().getRGB(17, 7))
    context.run(batch(CanvasOp.RESET, CanvasOp.FILTER, 1, GRAYSCALE, 1, CanvasOp.FILL_RECT, 0, 0, 5, 5))
    val gray = raster.ensure().getRGB(2, 2)
    assertEquals(gray and 0xFF, (gray shr 16) and 0xFF)
  }

  @Test
  fun `the effects of one drawing are made once, within the budget`() {
    val cache = EffectCache(budget = 4_000)
    var made = 0
    val make = {
      made++
      EffectResult(BufferedImage(1, 1, BufferedImage.TYPE_INT_ARGB), null)
    }
    repeat(2) { cache.get(EffectKey(IntArray(100) { 1 }, 10, "blur"), make) }
    assertEquals(1, made)
    repeat(10) { cache.get(EffectKey(IntArray(100) { _ -> it }, 10, "blur"), make) }
    assertTrue(cache.size <= 4_000)
    assertEquals(0, ColorMatrix.opacity(0f).values[18].toInt())
  }
}
