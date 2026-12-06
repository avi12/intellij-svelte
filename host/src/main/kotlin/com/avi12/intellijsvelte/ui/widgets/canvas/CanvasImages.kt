package com.avi12.intellijsvelte.ui.widgets.canvas

import com.avi12.intellijsvelte.ui.widgets.canvas.effects.ALPHA_SHIFT
import com.avi12.intellijsvelte.ui.widgets.canvas.effects.CHANNEL
import com.avi12.intellijsvelte.ui.widgets.canvas.effects.GREEN_SHIFT
import com.avi12.intellijsvelte.ui.widgets.canvas.effects.RED_SHIFT
import java.awt.image.BufferedImage
import java.io.ByteArrayInputStream
import java.util.Base64
import javax.imageio.ImageIO

private const val BYTES_PER_PIXEL = 4
private const val RED_BYTE = 0
private const val GREEN_BYTE = 1
private const val BLUE_BYTE = 2
private const val ALPHA_BYTE = 3

internal fun decodeImage(base64: String): BufferedImage? =
  ImageIO.read(ByteArrayInputStream(Base64.getDecoder().decode(base64)))

/** The web's `ImageData` bytes (red, green, blue, alpha) as a picture. */
internal fun imageOfPixels(
  base64: String,
  width: Int,
  height: Int
): BufferedImage {
  val bytes = Base64.getDecoder().decode(base64)
  val argb =
    IntArray(width * height) { index ->
      val at = index * BYTES_PER_PIXEL

      fun channel(offset: Int) = bytes[at + offset].toInt() and CHANNEL
      val opaque = (channel(RED_BYTE) shl RED_SHIFT) or (channel(GREEN_BYTE) shl GREEN_SHIFT)
      (channel(ALPHA_BYTE) shl ALPHA_SHIFT) or opaque or channel(BLUE_BYTE)
    }
  val image = BufferedImage(width, height, BufferedImage.TYPE_INT_ARGB)
  image.setRGB(0, 0, width, height, argb, 0, width)
  return image
}

/** A picture as the bytes of the web's `ImageData`, in base64. */
internal fun pixelsOfImage(image: BufferedImage): String {
  val argb = image.getRGB(0, 0, image.width, image.height, null, 0, image.width)
  val bytes = ByteArray(argb.size * BYTES_PER_PIXEL)
  argb.forEachIndexed { index, pixel ->
    val at = index * BYTES_PER_PIXEL
    bytes[at + RED_BYTE] = (pixel shr RED_SHIFT).toByte()
    bytes[at + GREEN_BYTE] = (pixel shr GREEN_SHIFT).toByte()
    bytes[at + BLUE_BYTE] = pixel.toByte()
    bytes[at + ALPHA_BYTE] = (pixel shr ALPHA_SHIFT).toByte()
  }
  return Base64.getEncoder().encodeToString(bytes)
}
