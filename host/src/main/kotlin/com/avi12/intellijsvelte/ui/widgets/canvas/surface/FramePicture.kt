package com.avi12.intellijsvelte.ui.widgets.canvas.surface

import java.awt.image.BufferedImage
import java.io.EOFException
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.channels.FileChannel
import java.nio.file.Path
import java.nio.file.StandardOpenOption

private const val BYTES_PER_PIXEL = 4

/** Where one frame lies: rows of BGRA pixels in the first or second [half] of [file]. */
internal data class FrameLocation(
  val file: Path,
  val width: Int,
  val height: Int,
  val half: Int,
  val isOpaque: Boolean
) {
  val byteCount: Int get() = Math.multiplyExact(Math.multiplyExact(width, height), BYTES_PER_PIXEL)
}

/**
 * Reads the frames of a canvas a GPU drew. Two pictures take turns, so the one on screen is never written; a reader
 * keeps its buffers between frames of one size.
 */
internal class FramePicture {
  private var bytes: ByteBuffer = ByteBuffer.allocate(0)
  private var pixels = IntArray(0)
  private val pictures = arrayOfNulls<BufferedImage>(2)
  private var next = 0

  @Synchronized
  fun read(location: FrameLocation): BufferedImage {
    val byteCount = location.byteCount
    val isResized = bytes.capacity() != byteCount
    if (isResized) {
      bytes = ByteBuffer.allocateDirect(byteCount).order(ByteOrder.LITTLE_ENDIAN)
      pixels = IntArray(byteCount / BYTES_PER_PIXEL)
    }
    bytes.clear()
    FileChannel.open(location.file, StandardOpenOption.READ).use { channel ->
      var position = byteCount.toLong() * location.half
      while (bytes.hasRemaining()) {
        val count = channel.read(bytes, position)
        val isCut = count < 0
        if (isCut) {
          throw EOFException("The frame at ${location.file} is shorter than $byteCount bytes")
        }
        position += count
      }
    }
    bytes.flip()
    // A little-endian BGRA pixel read as one int is ARGB
    bytes.asIntBuffer().get(pixels)
    val picture = pictureFor(location)
    picture.raster.setDataElements(0, 0, location.width, location.height, pixels)
    return picture
  }

  private fun pictureFor(location: FrameLocation): BufferedImage {
    val type =
      when {
        location.isOpaque -> BufferedImage.TYPE_INT_RGB
        else -> BufferedImage.TYPE_INT_ARGB_PRE
      }
    next = 1 - next
    val kept = pictures[next]
    val isFitting =
      kept != null && kept.width == location.width && kept.height == location.height && kept.type == type
    if (isFitting) {
      return requireNotNull(kept)
    }
    return BufferedImage(location.width, location.height, type).also { pictures[next] = it }
  }
}
