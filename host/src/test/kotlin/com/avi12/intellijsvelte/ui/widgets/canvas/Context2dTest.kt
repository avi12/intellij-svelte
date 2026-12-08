package com.avi12.intellijsvelte.ui.widgets.canvas

import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.ui.widgets.canvas.commands.CanvasOp
import com.avi12.intellijsvelte.ui.widgets.canvas.commands.CommandReader
import com.avi12.intellijsvelte.ui.widgets.canvas.paint.Context2d
import com.avi12.intellijsvelte.ui.widgets.canvas.surface.CanvasRaster
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

private const val RED = 0xFF0000FFL
private const val OPAQUE_RED = 0xFFFF0000.toInt()

class Context2dTest {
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
  fun `fills in device pixels through the transform and keeps the picture between batches`() {
    val raster = CanvasRaster(10, 10, 2.0)
    val context = Context2d(raster)
    context.run(batch(CanvasOp.FILL_COLOR, RED, CanvasOp.TRANSFORM, 1, 0, 0, 1, 2, 2, CanvasOp.FILL_RECT, 0, 0, 3, 3))
    context.run(batch(CanvasOp.FILL_RECT, 4, 4, 1, 1))
    val image = raster.ensure()
    assertEquals(20, image.width)
    assertEquals(OPAQUE_RED, image.getRGB(5, 5))
    assertEquals(OPAQUE_RED, image.getRGB(13, 13))
    assertEquals(0, image.getRGB(1, 1))
    assertEquals(OPAQUE_RED, raster.pixels(2, 2, 1, 1).getRGB(0, 0))
  }

  @Test
  fun `clips, clears, draws text and starts over on reset`() {
    val raster = CanvasRaster(40, 20)
    val context = Context2d(raster)
    val clipped =
      arrayOf<Any>(
        CanvasOp.BEGIN_PATH,
        CanvasOp.MOVE_TO,
        0,
        0,
        CanvasOp.LINE_TO,
        5,
        0,
        CanvasOp.LINE_TO,
        5,
        5,
        CanvasOp.LINE_TO,
        0,
        5,
        CanvasOp.CLIP,
        0
      )
    context.run(batch(*clipped, CanvasOp.FILL_RECT, 0, 0, 40, 20))
    assertEquals(0, raster.ensure().getRGB(10, 10))
    context.run(batch(CanvasOp.RESET, CanvasOp.FONT, 0, 0, 16, "sans-serif", CanvasOp.FILL_TEXT, "Hi", 2, 16, -1))
    val image = raster.ensure()
    val isInked = (0 until image.width).any { x -> (0 until image.height).any { y -> image.getRGB(x, y) != 0 } }
    assertTrue(isInked)
    context.run(batch(CanvasOp.CLEAR_RECT, 0, 0, 40, 20))
    assertEquals(0, image.getRGB(3, 12))
  }

  @Test
  fun `pixels put on the canvas come back as they were`() {
    val raster = CanvasRaster(2, 1)
    val data = pixelsOfImage(imageOfPixels("AQID/wUGB/8=", 2, 1))
    Context2d(raster).run(batch(CanvasOp.PUT_IMAGE_DATA, 0, 0, 2, 1, data))
    assertEquals("AQID/wUGB/8=", pixelsOfImage(raster.pixels(0, 0, 2, 1)))
  }
}
