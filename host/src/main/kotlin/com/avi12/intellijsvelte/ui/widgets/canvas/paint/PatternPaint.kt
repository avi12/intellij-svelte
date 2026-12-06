package com.avi12.intellijsvelte.ui.widgets.canvas.paint

import java.awt.Graphics2D
import java.awt.Paint
import java.awt.Shape
import java.awt.TexturePaint
import java.awt.geom.AffineTransform
import java.awt.geom.Rectangle2D
import java.awt.image.BufferedImage

/** Which ways a pattern repeats, in the plugin's order. */
internal enum class Repetition(
  val isAlongX: Boolean,
  val isAlongY: Boolean
) {
  REPEAT(true, true),
  REPEAT_X(true, false),
  REPEAT_Y(false, true),
  NO_REPEAT(false, false)
}

/** A picture of [density] pixels per CSS pixel as a paint, placed by [place]. */
internal class PatternPaint(
  private val image: BufferedImage,
  density: Double,
  private val repetition: Repetition,
  private val place: AffineTransform,
  private val tile: Rectangle2D = Rectangle2D.Double(0.0, 0.0, image.width / density, image.height / density),
  private val texture: TexturePaint = TexturePaint(image, tile)
) : Paint by texture {
  /** Fills [shape], given in the user space of [layer]; an axis that does not repeat ends with the picture. */
  fun fill(
    layer: Graphics2D,
    shape: Shape
  ) {
    val isFlat = place.determinant == 0.0
    if (isFlat) {
      return
    }
    layer.clip(shape)
    layer.transform(place)
    val area = place.createInverse().createTransformedShape(shape).bounds2D
    val left = area.x.takeIf { repetition.isAlongX } ?: tile.x
    val width = area.width.takeIf { repetition.isAlongX } ?: tile.width
    val top = area.y.takeIf { repetition.isAlongY } ?: tile.y
    val height = area.height.takeIf { repetition.isAlongY } ?: tile.height
    layer.paint = texture
    layer.fill(Rectangle2D.Double(left, top, width, height))
  }
}
