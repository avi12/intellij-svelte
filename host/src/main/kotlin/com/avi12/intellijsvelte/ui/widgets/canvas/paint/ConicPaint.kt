package com.avi12.intellijsvelte.ui.widgets.canvas.paint

import java.awt.Paint
import java.awt.PaintContext
import java.awt.Rectangle
import java.awt.RenderingHints
import java.awt.Transparency
import java.awt.geom.AffineTransform
import java.awt.geom.Point2D
import java.awt.geom.Rectangle2D
import java.awt.image.ColorModel
import java.awt.image.Raster
import java.awt.image.WritableRaster
import kotlin.math.atan2
import kotlin.math.floor

private const val FULL_TURN = Math.PI * 2
private const val PIXEL_MIDDLE = 0.5

/** `createConicGradient`: the colors of [ramp] turning clockwise around [center] from [startAngle]. */
internal class ConicPaint(
  private val center: Point2D,
  private val startAngle: Double,
  val ramp: ColorRamp
) : Paint {
  override fun getTransparency(): Int = Transparency.TRANSLUCENT

  override fun createContext(
    model: ColorModel?,
    deviceBounds: Rectangle?,
    userBounds: Rectangle2D?,
    transform: AffineTransform,
    hints: RenderingHints?
  ): PaintContext = Context(transform.createInverse())

  /** The color at a point of the user space, as ARGB. */
  fun colorAt(
    x: Double,
    y: Double
  ): Int {
    val turns = (atan2(y - center.y, x - center.x) - startAngle) / FULL_TURN
    return ramp.at(turns - floor(turns))
  }

  private inner class Context(
    private val inverse: AffineTransform
  ) : PaintContext {
    private var raster: WritableRaster? = null
    private var row = IntArray(0)

    override fun getColorModel(): ColorModel = ColorModel.getRGBdefault()

    override fun getRaster(
      left: Int,
      top: Int,
      width: Int,
      height: Int
    ): Raster {
      val kept = raster?.takeIf { it.width >= width && it.height >= height }
      val target = kept ?: colorModel.createCompatibleWritableRaster(width, height).also { raster = it }
      val isShort = row.size < width
      if (isShort) {
        row = IntArray(width)
      }
      val point = Point2D.Double()
      for (line in 0 until height) {
        for (column in 0 until width) {
          // The color of a pixel is that of its middle
          point.setLocation(left + column + PIXEL_MIDDLE, top + line + PIXEL_MIDDLE)
          inverse.transform(point, point)
          row[column] = colorAt(point.x, point.y)
        }
        target.setDataElements(0, line, width, 1, row)
      }
      return target
    }

    override fun dispose() {
      raster = null
    }
  }
}
