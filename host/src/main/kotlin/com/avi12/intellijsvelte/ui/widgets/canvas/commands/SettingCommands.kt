package com.avi12.intellijsvelte.ui.widgets.canvas.commands

import com.avi12.intellijsvelte.ui.widgets.canvas.Pictures
import com.avi12.intellijsvelte.ui.widgets.canvas.effects.readFilters
import com.avi12.intellijsvelte.ui.widgets.canvas.effects.readShadow
import com.avi12.intellijsvelte.ui.widgets.canvas.paint.COMPOSITES
import com.avi12.intellijsvelte.ui.widgets.canvas.paint.PaintState
import com.avi12.intellijsvelte.ui.widgets.canvas.paint.SmoothingQuality
import com.avi12.intellijsvelte.ui.widgets.canvas.paint.TextAlign
import com.avi12.intellijsvelte.ui.widgets.canvas.paint.TextBaseline
import com.avi12.intellijsvelte.ui.widgets.canvas.paint.TextStyle
import com.avi12.intellijsvelte.ui.widgets.canvas.paint.colorOf
import com.avi12.intellijsvelte.ui.widgets.canvas.paint.fontOf
import com.avi12.intellijsvelte.ui.widgets.canvas.paint.readGradient
import java.awt.geom.AffineTransform

/** The settings after a command that changes one; null for a command that changes none. */
internal fun PaintState.after(
  op: CanvasOp,
  reader: CommandReader,
  pictures: Pictures
): PaintState? = painted(op, reader) ?: patterned(op, reader, pictures) ?: lined(op, reader) ?: lettered(op, reader)

private fun PaintState.painted(
  op: CanvasOp,
  reader: CommandReader
): PaintState? =
  when (op) {
    CanvasOp.TRANSFORM -> transformed(reader)
    CanvasOp.SET_TRANSFORM -> copy(transform = matrix(reader))
    CanvasOp.FILL_COLOR -> copy(fill = colorOf(reader.number().toLong()))
    CanvasOp.STROKE_COLOR -> copy(stroke = colorOf(reader.number().toLong()))
    CanvasOp.FILL_GRADIENT -> copy(fill = readGradient(reader))
    CanvasOp.STROKE_GRADIENT -> copy(stroke = readGradient(reader))
    CanvasOp.GLOBAL_ALPHA -> copy(alpha = reader.number().toFloat())
    CanvasOp.COMPOSITE -> copy(composite = COMPOSITES[reader.int()])
    CanvasOp.IMAGE_SMOOTHING -> copy(isSmoothing = reader.flag())
    CanvasOp.SHADOW -> copy(effects = effects.copy(shadow = readShadow(reader)))
    CanvasOp.FILTER -> copy(effects = effects.copy(filters = readFilters(reader)))
    CanvasOp.SMOOTHING_QUALITY -> copy(quality = SmoothingQuality.entries[reader.int()])
    else -> null
  }

private fun PaintState.patterned(
  op: CanvasOp,
  reader: CommandReader,
  pictures: Pictures
): PaintState? =
  when (op) {
    CanvasOp.FILL_PATTERN -> copy(fill = pictures.pattern(reader) ?: fill)
    CanvasOp.STROKE_PATTERN -> copy(stroke = pictures.pattern(reader) ?: stroke)
    else -> null
  }

// The web lists the line caps and joins in the order Java numbers them
private fun PaintState.lined(
  op: CanvasOp,
  reader: CommandReader
): PaintState? =
  when (op) {
    CanvasOp.LINE_WIDTH -> copy(lineWidth = reader.number().toFloat())
    CanvasOp.LINE_CAP -> copy(lineCap = reader.int())
    CanvasOp.LINE_JOIN -> copy(lineJoin = reader.int())
    CanvasOp.MITER_LIMIT -> copy(miterLimit = reader.number().toFloat())
    CanvasOp.LINE_DASH -> dashed(reader)
    else -> null
  }

private fun PaintState.lettered(
  op: CanvasOp,
  reader: CommandReader
): PaintState? =
  when (op) {
    CanvasOp.FONT -> withFont(reader)
    CanvasOp.TEXT_ALIGN -> copy(textAlign = TextAlign.entries[reader.int()])
    CanvasOp.TEXT_STYLE -> copy(textStyle = TextStyle.of(reader))
    CanvasOp.TEXT_BASELINE -> copy(textBaseline = TextBaseline.entries[reader.int()])
    else -> null
  }

private const val MATRIX_VALUES = 6

private fun matrix(reader: CommandReader) = AffineTransform(reader.numbers(MATRIX_VALUES))

private fun PaintState.transformed(reader: CommandReader): PaintState {
  val next = AffineTransform(transform)
  next.concatenate(matrix(reader))
  return copy(transform = next)
}

private fun PaintState.dashed(reader: CommandReader): PaintState {
  val offset = reader.number().toFloat()
  return copy(dashOffset = offset, dash = List(reader.int()) { reader.number().toFloat() })
}

private fun PaintState.withFont(reader: CommandReader): PaintState {
  val isBold = reader.flag()
  val isItalic = reader.flag()
  val size = reader.number().toFloat()
  return copy(font = fontOf(reader.text(), isBold, isItalic, size))
}
