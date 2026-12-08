package com.avi12.intellijsvelte.ui.widgets.canvas

import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.ui.widgets.canvas.commands.CanvasOp
import com.avi12.intellijsvelte.ui.widgets.canvas.commands.CommandReader
import com.avi12.intellijsvelte.ui.widgets.canvas.paint.Context2d
import com.avi12.intellijsvelte.ui.widgets.canvas.surface.CanvasRaster
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

private const val RED = 0xFF0000FFL
private const val BLUE = 0x0000FFFFL
private const val OPAQUE_RED = 0xFFFF0000.toInt()
private const val OPAQUE_BLUE = 0xFF0000FF.toInt()

class PaintsTest {
  private fun batch(vararg commands: Any): CommandReader =
    CommandReader(
      commands.map<Any, JsonValue> {
        when (it) {
          is CanvasOp -> JsonNumber(it.ordinal.toDouble())
          is Number -> JsonNumber(it.toDouble())
          else -> JsonString(it.toString())
        }
      }
    )

  @Test
  fun `a conic gradient turns clockwise from its start angle`() {
    val raster = CanvasRaster(10, 10)
    val gradient = arrayOf<Any>(CanvasOp.FILL_GRADIENT, 2, 0, 5, 5, 4, 0, RED, 0.5, RED, 0.5, BLUE, 1, BLUE)
    Context2d(raster).run(batch(*gradient, CanvasOp.FILL_RECT, 0, 0, 10, 10))
    assertEquals(OPAQUE_RED, raster.ensure().getRGB(5, 8))
    assertEquals(OPAQUE_BLUE, raster.ensure().getRGB(5, 1))
  }

  @Test
  fun `a canvas copied keeps its picture, and repeats along one axis as a pattern`() {
    val source = CanvasRaster(2, 2, 2.0)
    Context2d(source).run(batch(CanvasOp.FILL_COLOR, RED, CanvasOp.FILL_RECT, 0, 0, 2, 2))
    val raster = CanvasRaster(10, 10)
    val context = Context2d(raster)
    context.pictures.copy(-1, source)
    source.resize(2, 2)
    context.run(batch(CanvasOp.FILL_PATTERN, -1, 1, 1, 0, 0, 1, 0, 0, CanvasOp.FILL_RECT, 0, 0, 10, 10))
    assertEquals(OPAQUE_RED, raster.ensure().getRGB(9, 1))
    assertEquals(0, raster.ensure().getRGB(9, 3))
    context.run(batch(CanvasOp.RESET, CanvasOp.DRAW_IMAGE, -1, 0, 0, 2, 2, 4, 4, 2, 2))
    assertEquals(OPAQUE_RED, raster.ensure().getRGB(5, 5))
    assertEquals(0, raster.ensure().getRGB(7, 7))
  }
}
