package com.avi12.intellijsvelte.ui.style.font.sfnt

import java.nio.ByteBuffer

private const val HEADER = 6
private const val RECORD = 12
private const val WINDOWS = 3
private const val UNICODE = 1
private const val AMERICAN = 0x409

// The places of a name in the table: the family, the whole name and the one PostScript knows
private val NAMES = listOf(1, 4, 6)

/** The names a font tells of itself (`name`). */
internal object FontNames {
  /**
   * The table of a font that has only [name]. Java keeps what it measures by the name of a font, its size and its style,
   * so two files of one family, or one variable font at two weights, would be taken for each other.
   */
  fun of(name: String): ByteArray {
    val written = name.toByteArray(Charsets.UTF_16BE)
    val table = ByteBuffer.allocate(HEADER + NAMES.size * RECORD + written.size)
    table.putWord(0).putWord(NAMES.size).putWord(HEADER + NAMES.size * RECORD)
    for (place in NAMES) {
      listOf(WINDOWS, UNICODE, AMERICAN, place, written.size, 0).forEach(table::putWord)
    }
    return table.put(written).array()
  }
}
