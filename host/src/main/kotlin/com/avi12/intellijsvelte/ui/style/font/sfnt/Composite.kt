package com.avi12.intellijsvelte.ui.style.font.sfnt

import java.nio.ByteBuffer

private const val GLYPH_HEADER = 10
private const val ARE_WORDS = 0x0001
private const val ARE_PLACES = 0x0002
private const val HAS_SCALE = 0x0008
private const val HAS_MORE = 0x0020
private const val HAS_TWO_SCALES = 0x0040
private const val HAS_MATRIX = 0x0080
private const val HAS_INSTRUCTIONS = 0x0100
private const val SCALE_SIZE = 2
private const val MATRIX_SIZE = 8

/** A glyph made of others, each with its place. */
internal class Composite private constructor(
  private val header: ByteArray,
  private val parts: List<Part>
) {
  private class Part(
    val flags: Int,
    val glyph: Int,
    val across: Int,
    val up: Int,
    /** How the part is scaled and turned, as the font has it. */
    val matrix: ByteArray
  )

  val size: Int
    get() = parts.size

  /** The glyph with each part moved, and without the instructions that fitted it as it was. */
  fun toBytes(shifts: GlyphShifts): ByteArray {
    val glyph = ByteBuffer.allocate(header.size + parts.sumOf { PART_SIZE + it.matrix.size })
    glyph.put(header)
    parts.forEachIndexed { index, part ->
      glyph.putWord((part.flags or ARE_WORDS) and HAS_INSTRUCTIONS.inv())
      glyph.putWord(part.glyph)
      // Parts joined at two of their points stay joined
      val isPlaced = part.flags and ARE_PLACES != 0
      glyph.putWord(part.across + (shifts.across[index].rounded().takeIf { isPlaced } ?: 0))
      glyph.putWord(part.up + (shifts.up[index].rounded().takeIf { isPlaced } ?: 0))
      glyph.put(part.matrix)
    }
    return glyph.array()
  }

  companion object {
    private const val PART_SIZE = 8

    fun read(glyph: ByteBuffer): Composite {
      val header = ByteArray(GLYPH_HEADER).also { glyph.get(0, it) }
      glyph.position(GLYPH_HEADER)
      val parts = ArrayList<Part>()
      var isLeft = true
      while (isLeft) {
        parts.add(readPart(glyph))
        isLeft = parts.last().flags and HAS_MORE != 0
      }
      return Composite(header, parts)
    }

    private fun readPart(glyph: ByteBuffer): Part {
      val flags = glyph.word()
      val index = glyph.word()
      val isPlace = flags and ARE_PLACES != 0
      val argument: () -> Int =
        when {
          flags and ARE_WORDS != 0 -> { -> glyph.getShort().toInt() }
          isPlace -> { -> glyph.get().toInt() }
          else -> glyph::byte
        }
      val across = argument()
      val up = argument()
      val matrixSize =
        when {
          flags and HAS_SCALE != 0 -> SCALE_SIZE
          flags and HAS_TWO_SCALES != 0 -> SCALE_SIZE * 2
          flags and HAS_MATRIX != 0 -> MATRIX_SIZE
          else -> 0
        }
      return Part(flags, index, across, up, ByteArray(matrixSize).also(glyph::get))
    }
  }
}
