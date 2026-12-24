package com.avi12.intellijsvelte.media

import java.awt.geom.AffineTransform
import java.awt.image.BufferedImage
import java.nio.ByteBuffer
import java.nio.ByteOrder

private const val BYTE = 0xFF
private const val SHORT = 0xFFFF
private const val MARKER_START = 0xFF
private const val JPEG_START = 0xFFD8
private const val EXIF_SEGMENT = 0xE1
private const val SCAN_SEGMENT = 0xDA
private const val EXIF_HEADER = "Exif\u0000\u0000"
private const val LITTLE_ENDIAN = "II"
private const val DIRECTORY_AT = 4
private const val ENTRY_BYTES = 12
private const val VALUE_IN_ENTRY = 8
private const val ORIENTATION_TAG = 0x112
private const val SEGMENT_HEADER = 4
private const val FIRST_SEGMENT = 2

/** How a camera was held when it took a photo, as the photo's Exif data says: what turns it upright. */
internal enum class PhotoOrientation(
  private val tag: Int,
  val isMirrored: Boolean,
  val quarterTurns: Int
) {
  UPRIGHT(1, false, 0),
  MIRRORED(2, true, 0),
  UPSIDE_DOWN(3, false, 2),
  FLIPPED(4, true, 2),
  MIRRORED_LEFT(5, true, 3),
  LEFT(6, false, 1),
  MIRRORED_RIGHT(7, true, 1),
  RIGHT(8, false, 3);

  companion object {
    /** The orientation a JPEG carries; any other picture is upright. */
    fun of(bytes: ByteArray): PhotoOrientation =
      runCatching { exifOf(bytes)?.let(::tagOf) }.getOrNull()?.let { tag -> entries.firstOrNull { it.tag == tag } }
        ?: UPRIGHT

    // The segments of a JPEG up to its pixels, each its marker, its length and its data
    private fun exifOf(bytes: ByteArray): ByteBuffer? {
      val file = ByteBuffer.wrap(bytes)
      val isJpeg = bytes.size > SEGMENT_HEADER && file.getShort(0).toInt() and SHORT == JPEG_START
      if (!isJpeg) {
        return null
      }
      var at = FIRST_SEGMENT
      while (isSegment(file, at)) {
        val marker = file.get(at + 1).toInt() and BYTE
        val length = file.getShort(at + 2).toInt() and SHORT
        val start = at + SEGMENT_HEADER
        val isExif =
          marker == EXIF_SEGMENT && String(bytes, start, EXIF_HEADER.length, Charsets.ISO_8859_1) == EXIF_HEADER
        if (isExif) {
          return file.slice(start + EXIF_HEADER.length, length - 2 - EXIF_HEADER.length)
        }
        val isPixels = marker == SCAN_SEGMENT
        if (isPixels) {
          return null
        }
        at += length + 2
      }
      return null
    }

    private fun isSegment(
      file: ByteBuffer,
      at: Int
    ) = at + SEGMENT_HEADER < file.limit() && file.get(at).toInt() and BYTE == MARKER_START

    // A TIFF header, then a directory of entries: a tag, a type, a count and the value
    private fun tagOf(exif: ByteBuffer): Int? {
      val order = String(byteArrayOf(exif.get(0), exif.get(1)), Charsets.ISO_8859_1)
      exif.order(ByteOrder.LITTLE_ENDIAN.takeIf { order == LITTLE_ENDIAN } ?: ByteOrder.BIG_ENDIAN)
      val directory = exif.getInt(DIRECTORY_AT)
      val count = exif.getShort(directory).toInt()
      return (0 until count)
        .map { directory + 2 + it * ENTRY_BYTES }
        .firstOrNull { exif.getShort(it).toInt() == ORIENTATION_TAG }
        ?.let { exif.getShort(it + VALUE_IN_ENTRY).toInt() }
    }
  }
}

/** A picture as it is stored, and as it looks upright. */
internal class OrientedPicture(
  val stored: BufferedImage,
  private val orientation: PhotoOrientation
) {
  val upright: BufferedImage by lazy { turned() }

  private fun turned(): BufferedImage {
    val isUpright = orientation == PhotoOrientation.UPRIGHT
    if (isUpright) {
      return stored
    }
    val isSideways = orientation.quarterTurns % 2 == 1
    val width = stored.height.takeIf { isSideways } ?: stored.width
    val height = stored.width.takeIf { isSideways } ?: stored.height
    val image = BufferedImage(width, height, BufferedImage.TYPE_INT_ARGB)
    val place = AffineTransform.getTranslateInstance(width / 2.0, height / 2.0)
    place.quadrantRotate(orientation.quarterTurns)
    if (orientation.isMirrored) {
      place.scale(-1.0, 1.0)
    }
    place.translate(-stored.width / 2.0, -stored.height / 2.0)
    val pen = image.createGraphics()
    pen.drawImage(stored, place, null)
    pen.dispose()
    return image
  }
}
