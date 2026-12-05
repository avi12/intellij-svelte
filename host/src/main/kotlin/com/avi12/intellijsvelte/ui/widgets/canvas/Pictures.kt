package com.avi12.intellijsvelte.ui.widgets.canvas

import java.awt.AlphaComposite
import java.awt.Graphics2D
import java.awt.RenderingHints
import java.awt.geom.AffineTransform
import java.awt.image.BufferedImage

/** The pictures a canvas was given, and the commands that put them and raw pixels on it. */
internal class Pictures {
  private val images = HashMap<Int, BufferedImage>()

  fun define(reader: CommandReader) {
    val id = reader.int()
    decodeImage(reader.text())?.let { images[id] = it }
  }

  fun drop(reader: CommandReader) {
    images.remove(reader.int())
  }

  fun draw(
    reader: CommandReader,
    brush: Brush,
    isSmoothing: Boolean
  ) {
    val image = images[reader.int()]
    val source = reader.rect()
    val target = reader.rect()
    val isMissing = image == null || source.isEmpty
    if (isMissing) {
      return
    }
    brush.inUserSpace { layer ->
      val interpolation =
        RenderingHints.VALUE_INTERPOLATION_BILINEAR.takeIf { isSmoothing }
          ?: RenderingHints.VALUE_INTERPOLATION_NEAREST_NEIGHBOR
      layer.setRenderingHint(RenderingHints.KEY_INTERPOLATION, interpolation)
      layer.clip(target)
      val place = AffineTransform.getTranslateInstance(target.x, target.y)
      place.scale(target.width / source.width, target.height / source.height)
      place.translate(-source.x, -source.y)
      layer.drawImage(image, place, null)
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
