package com.avi12.intellijsvelte.ui.style.font.sfnt

import java.nio.ByteBuffer

private const val FIXED = 65_536.0
private const val SHORT_FIXED = 16_384.0
private const val TAG = 4
private const val AXES_AT = 4
private const val COUNT_AT = 8
private const val SIZE_AT = 10
private const val FIXED_SIZE = 4
private const val MAPS_AT = 8
private const val NUMBERS = 3

/** A number between -2 and 2, in two bytes. */
internal fun ByteBuffer.share(): Double = getShort() / SHORT_FIXED

/** One axis a variable font can be moved along. */
internal data class FontAxis(
  val tag: String,
  val least: Double,
  val usual: Double,
  val most: Double
) {
  /** Where a value is between the ends of the axis: -1 at the least, 0 at the usual one, 1 at the most. */
  fun shareOf(value: Double): Double {
    val held = value.coerceIn(least, most)
    val isBelow = held < usual
    val span = (usual - least).takeIf { isBelow } ?: (most - usual)
    return ((held - usual) / span).takeIf { span > 0 } ?: 0.0
  }
}

/** The axes of a variable font (`fvar`), and how its maker bends each (`avar`). */
internal class FontAxes private constructor(
  val axes: List<FontAxis>,
  private val bends: List<List<Pair<Double, Double>>>
) {
  /** Where the font is on each axis, for the values asked by tag; an axis nobody names stays where it is. */
  fun placeOf(values: Map<String, Double>): DoubleArray =
    DoubleArray(axes.size) { index ->
      val axis = axes[index]
      bent(axis.shareOf(values[axis.tag] ?: axis.usual), bends.getOrNull(index).orEmpty())
    }

  private fun bent(
    share: Double,
    bend: List<Pair<Double, Double>>
  ): Double {
    val after = bend.indexOfFirst { it.first >= share }
    val isOutside = after <= 0
    if (isOutside) {
      return bend.getOrNull(after)?.second ?: share
    }
    val (from, to) = bend[after - 1]
    val (nextFrom, nextTo) = bend[after]
    return to + (nextTo - to) * (share - from) / (nextFrom - from)
  }

  companion object {
    /** Null for a font that has one shape. */
    fun of(tables: FontTables): FontAxes? {
      val table = tables["fvar"] ?: return null
      val first = table.word(AXES_AT)
      val size = table.word(SIZE_AT)
      val axes =
        (0 until table.word(COUNT_AT)).map { index ->
          val at = first + index * size
          val (least, usual, most) = List(NUMBERS) { table.getInt(at + TAG + it * FIXED_SIZE) / FIXED }
          val tag = ByteArray(TAG).also { table.get(at, it) }
          FontAxis(String(tag, Charsets.ISO_8859_1), least, usual, most)
        }
      return FontAxes(axes, bendsOf(tables["avar"], axes.size))
    }

    private fun bendsOf(
      table: ByteBuffer?,
      count: Int
    ): List<List<Pair<Double, Double>>> {
      table ?: return emptyList()
      table.position(MAPS_AT)
      return List(count) { List(table.word()) { table.share() to table.share() } }
    }
  }
}
