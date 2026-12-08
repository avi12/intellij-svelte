package com.avi12.intellijsvelte.ui.widgets.canvas.commands

import java.awt.geom.AffineTransform

private const val QUADRATIC_POINTS = 2
private const val BEZIER_POINTS = 3

/** Runs a command that builds the current path; false for any other command. */
internal fun PathBuilder.apply(
  op: CanvasOp,
  reader: CommandReader,
  transform: AffineTransform
): Boolean {
  when (op) {
    CanvasOp.BEGIN_PATH -> begin()
    CanvasOp.CLOSE_PATH -> close()
    CanvasOp.MOVE_TO -> moveTo(transform, reader.point())
    CanvasOp.LINE_TO -> lineTo(transform, reader.point())
    CanvasOp.QUADRATIC_TO -> curveTo(transform, List(QUADRATIC_POINTS) { reader.point() })
    CanvasOp.BEZIER_TO -> curveTo(transform, List(BEZIER_POINTS) { reader.point() })
    else -> return false
  }
  return true
}
