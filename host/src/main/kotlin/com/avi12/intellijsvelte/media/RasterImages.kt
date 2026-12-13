package com.avi12.intellijsvelte.media

import java.awt.image.BufferedImage
import javax.imageio.ImageIO

/**
 * Raster pictures read by what their bytes are: whatever the JVM decodes (PNG, JPEG, GIF, BMP, TIFF), but never a
 * file the sniffer knows to be something else, so a video or an SVG under a picture's name is no picture.
 */
internal object RasterImages {
  /** What the bytes say they are, or null when no sniffer signature fits (the JVM may still decode them). */
  fun kindOf(bytes: ByteArray) = MediaSniffer.sniff(bytes)

  /** Null when the bytes are a video or an SVG, or the JVM cannot decode them. */
  fun read(bytes: ByteArray): BufferedImage? {
    val kind = kindOf(bytes)
    val isNotRaster = kind == MediaKind.SVG || kind?.isVideo == true
    if (isNotRaster) {
      return null
    }
    return ImageIO.read(bytes.inputStream())
  }
}
