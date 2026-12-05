package com.avi12.intellijsvelte.ui.widgets.canvas

import com.avi12.intellijsvelte.json.JsonValue
import java.awt.Graphics2D
import java.awt.image.BufferedImage
import javax.swing.JComponent
import kotlin.math.roundToInt

/**
 * The component of a canvas: it shows the picture of the context drawn on it, the 2D one painted here or the frames a
 * GPU drew.
 */
internal class CanvasSurface(
  private val deviceScale: (JComponent) -> Pair<Double, Double>,
  private val onLost: () -> Unit
) : JComponent() {
  val raster = CanvasRaster(DEFAULT_WIDTH, DEFAULT_HEIGHT)
  val context2d = Context2d(raster)
  val frames = FramePicture()
  private var frame: BufferedImage? = null

  /** Shows a frame [frames] read. */
  fun show(picture: BufferedImage) {
    frame = picture
    repaint()
  }

  fun draw(commands: List<JsonValue>) {
    matchScale()
    context2d.run(CommandReader(commands))
    repaint()
  }

  fun resizePicture(
    width: Int,
    height: Int
  ) {
    raster.resize(width, height)
    revalidate()
    repaint()
  }

  override fun getPreferredSize(): java.awt.Dimension {
    val (userScale, _) = deviceScale(this)
    return java.awt.Dimension((raster.width * userScale).roundToInt(), (raster.height * userScale).roundToInt())
  }

  override fun getMinimumSize(): java.awt.Dimension = preferredSize

  override fun paintComponent(graphics: java.awt.Graphics) {
    val isRescaled = matchScale()
    if (isRescaled) {
      onLost()
    }
    val picture = frame ?: raster.image ?: return
    val canvas = graphics.create() as? Graphics2D ?: return
    val size = preferredSize
    canvas.drawImage(picture, 0, 0, size.width, size.height, null)
    canvas.dispose()
  }

  /** Holds the picture at the density of the screen it is on; answers whether a drawn picture had to be resampled. */
  private fun matchScale(): Boolean {
    val (userScale, screenScale) = deviceScale(this)
    val wanted = userScale * screenScale
    val isSame = wanted == raster.scale
    if (isSame) {
      return false
    }
    val isDrawn = raster.image != null
    raster.rescale(wanted)
    return isDrawn
  }

  private companion object {
    const val DEFAULT_WIDTH = 300
    const val DEFAULT_HEIGHT = 150
  }
}
