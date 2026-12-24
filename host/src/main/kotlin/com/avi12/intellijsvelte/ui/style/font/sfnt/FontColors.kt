package com.avi12.intellijsvelte.ui.style.font.sfnt

import com.avi12.intellijsvelte.ui.style.motion.blend.ColorBlend
import com.avi12.intellijsvelte.ui.style.text.FontPalette
import java.nio.ByteBuffer
import java.nio.ByteOrder

private const val ENTRIES_AT = 2
private const val PALETTES_AT = 4
private const val RECORDS_AT = 8
private const val FIRST_AT = 12
private const val COLOR_SIZE = 4
private const val FOR_LIGHT = 1
private const val FOR_DARK = 2

/** The colors of a color font (`CPAL`). Java always draws with the first palette, so the one asked for is put there. */
internal class FontColors(
  private val table: ByteBuffer
) {
  private val entries = table.word(ENTRIES_AT)
  private val palettes = table.word(PALETTES_AT)

  fun with(palette: FontPalette): ByteArray {
    val next = ByteBuffer.wrap(table.array().copyOf()).order(ByteOrder.LITTLE_ENDIAN)
    colorsOf(palette).forEachIndexed { entry, color -> next.putInt(placeOf(0) + entry * COLOR_SIZE, color) }
    return next.array()
  }

  // A color is stored blue first, which is its bytes from the lowest up
  private fun colorsOf(palette: FontPalette): List<Int> {
    palette.mix?.let { (from, to, mix) ->
      return colorsOf(from).zip(colorsOf(to)) { start, end -> ColorBlend.blend(start, end, mix) }
    }
    val index = (palette.index ?: groundOf(palette.isForDark)).takeIf { it in 0 until palettes } ?: 0
    val records = table.duplicate().order(ByteOrder.LITTLE_ENDIAN)
    return List(entries) { palette.colors[it] ?: records.getInt(placeOf(index) + it * COLOR_SIZE) }
  }

  private fun placeOf(palette: Int): Int =
    table.getInt(RECORDS_AT) + table.word(FIRST_AT + palette * Short.SIZE_BYTES) * COLOR_SIZE

  // The first palette its maker marked for the ground, where the font says so
  private fun groundOf(isForDark: Boolean): Int {
    val hasMarks = table.word(0) > 0
    val marks = table.takeIf { hasMarks }?.getInt(FIRST_AT + palettes * Short.SIZE_BYTES)?.takeIf { it > 0 } ?: return 0
    val wanted = FOR_DARK.takeIf { isForDark } ?: FOR_LIGHT
    return (0 until palettes).firstOrNull { table.getInt(marks + it * Int.SIZE_BYTES) and wanted != 0 } ?: 0
  }
}
