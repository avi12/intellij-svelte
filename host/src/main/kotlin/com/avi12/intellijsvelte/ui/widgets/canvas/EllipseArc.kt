package com.avi12.intellijsvelte.ui.widgets.canvas

import java.awt.geom.Point2D

/** An elliptic arc, in radians, clockwise when [sweep] is positive. */
internal data class EllipseArc(
  val center: Point2D.Double,
  val radiusX: Double,
  val radiusY: Double,
  val rotation: Double,
  val start: Double,
  val sweep: Double
) {
  companion object {
    fun of(reader: CommandReader): EllipseArc =
      EllipseArc(
        reader.point(),
        reader.number(),
        reader.number(),
        reader.number(),
        reader.number(),
        reader.number()
      )
  }
}
