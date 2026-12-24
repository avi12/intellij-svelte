package com.avi12.intellijsvelte.ui.style.font.sfnt

import java.nio.ByteBuffer

private const val GLYPH_HEADER = 10
private const val X_IS_BYTE = 0x02
private const val Y_IS_BYTE = 0x04
private const val REPEATS = 0x08
private const val X_IS_SAME = 0x10
private const val Y_IS_SAME = 0x20

// Whether a point is on the curve, and whether contours may lie over each other
private const val KEPT = 0x41
private const val POINT_SIZE = 5
private const val BOX = 4

/** The points of one glyph that is drawn itself, not made of others. */
internal class Outline(
  /** The last point of each contour. */
  val ends: IntArray,
  val across: DoubleArray,
  val up: DoubleArray,
  private val flags: IntArray
) {
  val left: Int
    get() = (across.minOrNull() ?: 0.0).rounded()

  /** The same contours with their points in other places. */
  fun with(
    across: DoubleArray,
    up: DoubleArray
  ) = Outline(ends, across, up, flags)

  /** The glyph as a font holds it, without the instructions that fitted the outline it was. */
  fun toBytes(): ByteArray {
    val points = across.size
    val glyph = ByteBuffer.allocate(GLYPH_HEADER + (ends.size + 1) * Short.SIZE_BYTES + points * POINT_SIZE)
    val columns = across.map { it.rounded() }
    val rows = up.map { it.rounded() }
    glyph.putWord(ends.size)
    listOf(columns.min(), rows.min(), columns.max(), rows.max()).forEach(glyph::putWord)
    ends.forEach(glyph::putWord)
    glyph.putWord(0)
    flags.forEach { glyph.put((it and KEPT).toByte()) }
    for (line in listOf(columns, rows)) {
      line.forEachIndexed { index, value -> glyph.putWord(value - (line.getOrNull(index - 1) ?: 0)) }
    }
    return glyph.array()
  }

  companion object {
    /** The outline of a glyph that has [contours] of them. */
    fun read(
      glyph: ByteBuffer,
      contours: Int
    ): Outline {
      glyph.position(Short.SIZE_BYTES * (1 + BOX))
      val ends = IntArray(contours) { glyph.word() }
      val instructions = glyph.word()
      glyph.position(glyph.position() + instructions)
      val flags = readFlags(glyph, ends.last() + 1)
      val across = readLine(glyph, flags, X_IS_BYTE, X_IS_SAME)
      return Outline(ends, across, readLine(glyph, flags, Y_IS_BYTE, Y_IS_SAME), flags)
    }

    private fun readFlags(
      glyph: ByteBuffer,
      count: Int
    ): IntArray {
      val flags = ArrayList<Int>(count)
      var isLeft = count > 0
      while (isLeft) {
        val flag = glyph.byte()
        val times = 1 + (glyph.takeIf { flag and REPEATS != 0 }?.byte() ?: 0)
        repeat(times) { flags.add(flag) }
        isLeft = flags.size < count
      }
      return flags.toIntArray()
    }

    // Each coordinate is written as how far it is from the last
    private fun readLine(
      glyph: ByteBuffer,
      flags: IntArray,
      byteFlag: Int,
      sameFlag: Int
    ): DoubleArray {
      var place = 0
      return DoubleArray(flags.size) { index ->
        val isSame = flags[index] and sameFlag != 0
        val isByte = flags[index] and byteFlag != 0
        place +=
          when {
            isByte -> glyph.byte().let { distance -> distance.takeIf { isSame } ?: -distance }
            isSame -> 0
            else -> glyph.getShort().toInt()
          }
        place.toDouble()
      }
    }
  }
}

internal fun Double.rounded(): Int = Math.round(this).toInt()
