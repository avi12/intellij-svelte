package com.avi12.intellijsvelte.media

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.awt.Color
import java.awt.image.BufferedImage
import java.nio.ByteBuffer
import java.nio.ByteOrder

private const val RED = 0xFFFF0000.toInt()
private const val ORIENTATION_TAG = 0x112

class PhotoOrientationTest {
  // The start of a JPEG whose Exif data has one entry, the orientation
  private fun photo(
    tag: Int,
    order: ByteOrder
  ): ByteArray {
    val exif = ByteBuffer.allocate(26).order(order)
    exif.put(("II".takeIf { order == ByteOrder.LITTLE_ENDIAN } ?: "MM").toByteArray())
    exif.putShort(42).putInt(8).putShort(1)
    exif
      .putShort(ORIENTATION_TAG.toShort())
      .putShort(3)
      .putInt(1)
      .putShort(tag.toShort())
      .putShort(0)
      .putInt(0)
    val segment = "Exif\u0000\u0000".toByteArray(Charsets.ISO_8859_1) + exif.array()
    val head = ByteBuffer.allocate(6).putShort(0xFFD8.toShort()).putShort(0xFFE1.toShort())
    return head.putShort((segment.size + 2).toShort()).array() + segment + ByteArray(8)
  }

  @Test
  fun `the camera's note is read in both byte orders`() {
    assertEquals(PhotoOrientation.LEFT, PhotoOrientation.of(photo(6, ByteOrder.LITTLE_ENDIAN)))
    assertEquals(PhotoOrientation.UPSIDE_DOWN, PhotoOrientation.of(photo(3, ByteOrder.BIG_ENDIAN)))
    assertEquals(PhotoOrientation.UPRIGHT, PhotoOrientation.of(photo(99, ByteOrder.BIG_ENDIAN)))
    assertEquals(PhotoOrientation.UPRIGHT, PhotoOrientation.of(byteArrayOf(1, 2, 3)))
  }

  @Test
  fun `a photo is turned upright`() {
    // Its first pixel is red, which a quarter turn puts at the top right
    val stored = BufferedImage(3, 2, BufferedImage.TYPE_INT_ARGB)
    stored.setRGB(0, 0, Color.RED.rgb)
    val turned = OrientedPicture(stored, PhotoOrientation.LEFT).upright
    assertEquals(2, turned.width)
    assertEquals(3, turned.height)
    assertEquals(RED, turned.getRGB(1, 0))
    val mirrored = OrientedPicture(stored, PhotoOrientation.MIRRORED).upright
    assertEquals(RED, mirrored.getRGB(2, 0))
  }
}
