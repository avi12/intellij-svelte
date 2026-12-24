package com.avi12.intellijsvelte.ui.widgets.canvas.surface

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.ui.interaction.pointer.isPointerTarget
import com.avi12.intellijsvelte.ui.widgets.canvas.commands.CanvasQueue
import com.avi12.intellijsvelte.ui.widgets.canvas.commands.CommandReader
import com.avi12.intellijsvelte.ui.widgets.canvas.paint.Context2d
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
  /** Painted on [CanvasQueue] only. */
  val raster = CanvasRaster(DEFAULT_WIDTH, DEFAULT_HEIGHT)
  private val context2d = Context2d(raster)
  val frames = FramePicture()
  private val front = FrontPicture()
  private var frame: BufferedImage? = null
  var cssWidth = DEFAULT_WIDTH
    private set
  var cssHeight = DEFAULT_HEIGHT
    private set
  private var density = 1.0
  private var isDrawn = false

  /** Shows a frame [frames] read. */
  fun show(picture: BufferedImage) {
    frame = picture
    repaint()
  }

  fun draw(commands: List<JsonValue>) {
    matchScale()
    isDrawn = true
    paintOffThread { context2d.run(CommandReader(commands)) }
  }

  /** Keeps [source] as it is now as the picture [image] of this canvas. */
  fun keepCopy(
    source: CanvasSurface,
    image: Int
  ) = CanvasQueue.submit { context2d.pictures.copy(image, source.raster) }

  fun resizePicture(
    width: Int,
    height: Int
  ) {
    cssWidth = width
    cssHeight = height
    isDrawn = false
    paintOffThread { raster.resize(width, height) }
    revalidate()
  }

  override fun contains(
    x: Int,
    y: Int
  ): Boolean = isPointerTarget(x, y) && super.contains(x, y)

  override fun getPreferredSize(): java.awt.Dimension {
    val (userScale, _) = deviceScale(this)
    return java.awt.Dimension((cssWidth * userScale).roundToInt(), (cssHeight * userScale).roundToInt())
  }

  override fun getMinimumSize(): java.awt.Dimension = preferredSize

  override fun paintComponent(graphics: java.awt.Graphics) {
    val isRescaled = matchScale()
    if (isRescaled) {
      onLost()
    }
    val canvas = graphics.create() as? Graphics2D ?: return
    val size = preferredSize
    val shown = frame
    val isPainted2d = shown == null
    if (isPainted2d) {
      front.paint(canvas, size.width, size.height)
    } else {
      canvas.drawImage(shown, 0, 0, size.width, size.height, null)
    }
    canvas.dispose()
  }

  private fun paintOffThread(work: () -> Unit) {
    CanvasQueue.submit {
      work()
      front.publish(raster.image)
      repaint()
    }
  }

  /** Holds the picture at the density of the screen it is on; answers whether a drawn picture had to be resampled. */
  private fun matchScale(): Boolean {
    val (userScale, screenScale) = deviceScale(this)
    val wanted = userScale * screenScale
    val isSame = wanted == density
    if (isSame) {
      return false
    }
    density = wanted
    paintOffThread { raster.rescale(wanted) }
    return isDrawn
  }

  private companion object {
    const val DEFAULT_WIDTH = 300
    const val DEFAULT_HEIGHT = 150
  }
}
