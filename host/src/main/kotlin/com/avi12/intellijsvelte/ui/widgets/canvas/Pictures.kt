package com.avi12.intellijsvelte.ui.widgets.canvas

import com.avi12.intellijsvelte.ui.widgets.canvas.commands.CommandReader
import com.avi12.intellijsvelte.ui.widgets.canvas.paint.Brush
import com.avi12.intellijsvelte.ui.widgets.canvas.paint.PatternPaint
import com.avi12.intellijsvelte.ui.widgets.canvas.paint.Repetition
import com.avi12.intellijsvelte.ui.widgets.canvas.surface.CanvasRaster
import java.awt.AlphaComposite
import java.awt.Graphics2D
import java.awt.RenderingHints
import java.awt.geom.AffineTransform
import java.awt.image.BufferedImage

/** One picture of [density] pixels per CSS pixel. */
internal class Picture(
  val image: BufferedImage,
  val density: Double = 1.0
)

private const val MATRIX_VALUES = 6

/** The pictures a canvas was given, and the commands that put them and raw pixels on it. */
internal class Pictures {
  private val images = HashMap<Int, Picture>()

  fun define(reader: CommandReader) {
    val id = reader.int()
    decodeImage(reader.text())?.let { images[id] = Picture(it) }
  }

  fun drop(reader: CommandReader) {
    images.remove(reader.int())
  }

  /** Keeps what [source] shows now under [id]; a copy of the same size is written over. */
  fun copy(
    id: Int,
    source: CanvasRaster
  ) {
    val drawn = source.ensure()
    val kept = images[id]?.image
    val isFitting = kept != null && kept.width == drawn.width && kept.height == drawn.height
    val target = kept.takeIf { isFitting } ?: BufferedImage(drawn.width, drawn.height, drawn.type)
    val canvas = target.createGraphics()
    canvas.composite = AlphaComposite.Src
    canvas.drawImage(drawn, 0, 0, null)
    canvas.dispose()
    images[id] = Picture(target, source.scale)
  }

  /** The paint of one pattern command; null for a picture the canvas does not have. */
  fun pattern(reader: CommandReader): PatternPaint? {
    val picture = images[reader.int()]
    val repetition = Repetition.entries[reader.int()]
    val place = AffineTransform(reader.numbers(MATRIX_VALUES))
    return picture?.let { PatternPaint(it.image, it.density, repetition, place) }
  }

  fun draw(
    reader: CommandReader,
    brush: Brush,
    interpolation: Any
  ) {
    val picture = images[reader.int()]
    val source = reader.rect()
    val target = reader.rect()
    val isMissing = picture == null || source.isEmpty
    if (isMissing) {
      return
    }
    brush.inUserSpace(target) { layer ->
      layer.setRenderingHint(RenderingHints.KEY_INTERPOLATION, interpolation)
      layer.clip(target)
      val place = AffineTransform.getTranslateInstance(target.x, target.y)
      place.scale(target.width / (source.width * picture.density), target.height / (source.height * picture.density))
      place.translate(-source.x * picture.density, -source.y * picture.density)
      layer.drawImage(picture.image, place, null)
    }
  }

  /** `putImageData` ignores the transform, the clip and the compositing, and replaces what is there. */
  fun putPixels(
    reader: CommandReader,
    canvas: Graphics2D,
    scale: Double
  ) {
    val left = reader.number()
    val top = reader.number()
    val width = reader.int()
    val height = reader.int()
    val image = imageOfPixels(reader.text(), width, height)
    val layer = canvas.create() as? Graphics2D ?: return
    layer.scale(scale, scale)
    layer.composite = AlphaComposite.Src
    layer.drawImage(image, AffineTransform.getTranslateInstance(left, top), null)
    layer.dispose()
  }
}
