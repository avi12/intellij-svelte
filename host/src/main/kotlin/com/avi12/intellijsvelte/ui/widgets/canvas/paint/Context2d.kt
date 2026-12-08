package com.avi12.intellijsvelte.ui.widgets.canvas.paint

import com.avi12.intellijsvelte.ui.widgets.canvas.Pictures
import com.avi12.intellijsvelte.ui.widgets.canvas.commands.CanvasOp
import com.avi12.intellijsvelte.ui.widgets.canvas.commands.CommandReader
import com.avi12.intellijsvelte.ui.widgets.canvas.commands.PathBuilder
import com.avi12.intellijsvelte.ui.widgets.canvas.commands.after
import com.avi12.intellijsvelte.ui.widgets.canvas.commands.apply
import com.avi12.intellijsvelte.ui.widgets.canvas.effects.EffectLayer
import com.avi12.intellijsvelte.ui.widgets.canvas.surface.CanvasRaster
import java.awt.AlphaComposite
import java.awt.Graphics2D
import java.awt.RenderingHints
import java.awt.Shape
import java.awt.geom.AffineTransform
import java.awt.geom.Area
import java.awt.geom.Path2D

/**
 * The 2D context of a canvas: runs batches of commands on its [raster]. It holds the settings between batches, as
 * a context does on the web. Nothing here is of the IDE, so it paints in a plain test.
 */
internal class Context2d(
  private val raster: CanvasRaster
) {
  private var state = PaintState()
  private val saved = ArrayDeque<PaintState>()
  private val current = PathBuilder()
  private val scratch = PathBuilder()
  private var paths = current
  val pictures = Pictures()
  private val effectLayer = EffectLayer()

  fun run(reader: CommandReader) {
    val canvas = raster.graphics()
    try {
      canvas.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON)
      canvas.setRenderingHint(RenderingHints.KEY_STROKE_CONTROL, RenderingHints.VALUE_STROKE_PURE)
      while (reader.hasNext()) {
        apply(reader.op(), reader, canvas)
      }
    } finally {
      canvas.dispose()
    }
  }

  private fun apply(
    op: CanvasOp,
    reader: CommandReader,
    canvas: Graphics2D
  ) {
    val isPath = paths.apply(op, reader, state.transform)
    if (isPath) {
      return
    }
    val changed = state.after(op, reader, pictures)
    val isSetting = changed != null
    if (isSetting) {
      state = changed
      return
    }
    val brush = Brush(canvas, raster, state, effectLayer)
    val isShape = drawShape(op, reader, brush)
    if (!isShape) {
      drawOther(op, reader, canvas, brush)
    }
  }

  private fun drawShape(
    op: CanvasOp,
    reader: CommandReader,
    brush: Brush
  ): Boolean {
    when (op) {
      CanvasOp.FILL -> brush.fill(ruled(reader))
      CanvasOp.STROKE -> brush.stroke(paths.path)
      CanvasOp.FILL_RECT -> brush.fill(placed(reader))
      CanvasOp.STROKE_RECT -> brush.stroke(placed(reader))
      CanvasOp.CLEAR_RECT -> brush.clear(placed(reader))
      CanvasOp.FILL_TEXT -> text(reader)?.let(brush::fill)
      CanvasOp.STROKE_TEXT -> text(reader)?.let(brush::stroke)
      else -> return false
    }
    return true
  }

  private fun drawOther(
    op: CanvasOp,
    reader: CommandReader,
    canvas: Graphics2D,
    brush: Brush
  ) {
    when (op) {
      CanvasOp.RESET -> reset(canvas)
      CanvasOp.SAVE -> saved.addLast(state)
      CanvasOp.RESTORE -> state = saved.removeLastOrNull() ?: state
      CanvasOp.CLIP -> clip(ruled(reader))
      CanvasOp.SCRATCH_PATH -> paths = scratch.also { it.begin() }
      CanvasOp.CURRENT_PATH -> paths = current
      CanvasOp.DEFINE_IMAGE -> pictures.define(reader)
      CanvasOp.DRAW_IMAGE -> pictures.draw(reader, brush, state.interpolation())
      CanvasOp.DROP_IMAGE -> pictures.drop(reader)
      CanvasOp.PUT_IMAGE_DATA -> pictures.putPixels(reader, canvas, raster.scale)
      else -> error("$op was not applied")
    }
  }

  private fun reset(canvas: Graphics2D) {
    state = PaintState()
    saved.clear()
    paths = current
    paths.begin()
    canvas.transform = AffineTransform()
    canvas.clip = null
    canvas.composite = AlphaComposite.Clear
    canvas.fillRect(0, 0, raster.ensure().width, raster.ensure().height)
  }

  /** The current path with the fill rule the command names. */
  private fun ruled(reader: CommandReader): Path2D {
    val isEvenOdd = reader.flag()
    paths.path.windingRule = Path2D.WIND_EVEN_ODD.takeIf { isEvenOdd } ?: Path2D.WIND_NON_ZERO
    return paths.path
  }

  /** A rectangle command's shape in the canvas's coordinates. */
  private fun placed(reader: CommandReader): Shape = state.transform.createTransformedShape(reader.rect())

  private fun text(reader: CommandReader): Shape? {
    val text = reader.text()
    val left = reader.number()
    val top = reader.number()
    val outline = textOutline(text, state, left, top, reader.number()) ?: return null
    return state.transform.createTransformedShape(outline)
  }

  private fun clip(shape: Shape) {
    val next = Area(shape)
    state.clip?.let { next.intersect(Area(it)) }
    state = state.copy(clip = next)
  }
}
