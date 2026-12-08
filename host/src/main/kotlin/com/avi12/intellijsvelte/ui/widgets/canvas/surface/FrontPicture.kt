package com.avi12.intellijsvelte.ui.widgets.canvas.surface

import java.awt.AlphaComposite
import java.awt.Graphics2D
import java.awt.image.BufferedImage

/** The picture on screen: a copy of the one being painted, so the UI thread never shows half a batch. */
internal class FrontPicture {
  private var image: BufferedImage? = null

  /** Takes what [source] holds now; the buffer is kept while the size stays. */
  @Synchronized
  fun publish(source: BufferedImage?) {
    val isEmpty = source == null
    if (isEmpty) {
      image = null
      return
    }
    val kept = image
    val isFitting = kept != null && kept.width == source.width && kept.height == source.height
    val target = kept.takeIf { isFitting } ?: BufferedImage(source.width, source.height, source.type)
    val canvas = target.createGraphics()
    canvas.composite = AlphaComposite.Src
    canvas.drawImage(source, 0, 0, null)
    canvas.dispose()
    image = target
  }

  @Synchronized
  fun paint(
    canvas: Graphics2D,
    width: Int,
    height: Int
  ): Boolean {
    val picture = image ?: return false
    canvas.drawImage(picture, 0, 0, width, height, null)
    return true
  }
}
