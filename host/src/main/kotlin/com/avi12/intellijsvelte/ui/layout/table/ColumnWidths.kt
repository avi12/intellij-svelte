package com.avi12.intellijsvelte.ui.layout.table

import com.avi12.intellijsvelte.ui.layout.flex.wholePixels

/** What one column of a table asks: the least it takes, what its cells like best, and a width a style gives it. */
internal data class ColumnAsk(
  val least: Int = 0,
  val natural: Int = 0,
  val set: Int? = null
) {
  /** What the column gets when nothing is short. */
  val wanted: Int
    get() = maxOf(least, set ?: natural)

  /** What both ask of one column. */
  fun with(other: ColumnAsk) =
    ColumnAsk(maxOf(least, other.least), maxOf(natural, other.natural), listOfNotNull(set, other.set).maxOrNull())
}

/** CSS's column widths, in the [room] a table has for them, or as wide as they like when that is null. */
internal object ColumnWidths {
  /** Every column its least, then toward what it wants, then a share of what is left by that. */
  fun automatic(
    columns: List<ColumnAsk>,
    room: Int?
  ): List<Int> {
    val wanted = columns.sumOf { it.wanted }
    val least = columns.sumOf { it.least }
    return when {
      room == null || room == wanted -> columns.map { it.wanted }
      room <= least -> columns.map { it.least }
      room < wanted -> shared(columns.map { it.least }, columns.map { it.wanted - it.least }, room - least)
      else -> shared(columns.map { it.wanted }, growing(columns), room - wanted)
    }
  }

  /** A set width is kept, and the other columns are as wide as each other. */
  fun fixed(
    columns: List<ColumnAsk>,
    room: Int
  ): List<Int> {
    val isAllSet = columns.all { it.set != null }
    val left = (room - columns.sumOf { it.set ?: 0 }).coerceAtLeast(0)
    if (isAllSet) {
      return shared(columns.map { it.set ?: 0 }, columns.map { it.set ?: 0 }, left)
    }
    return shared(columns.map { it.set ?: 0 }, columns.map { (it.set == null).compareTo(false) }, left)
  }

  // A column with a width of its own grows only when all of them have one
  private fun growing(columns: List<ColumnAsk>): List<Int> {
    val open = columns.map { it.wanted.takeIf { _ -> it.set == null } ?: 0 }
    return open.takeIf { it.sum() > 0 } ?: columns.map { it.wanted }
  }

  private fun shared(
    widths: List<Int>,
    shares: List<Int>,
    space: Int
  ): List<Int> {
    val all = shares.sum()
    val extra =
      when (all) {
        0 -> wholePixels(widths.map { space.toDouble() / widths.size })
        else -> wholePixels(shares.map { space.toDouble() * it / all })
      }
    return widths.mapIndexed { index, width -> width + extra[index] }
  }
}
