package com.avi12.intellijsvelte.ui.layout.columns

/** How many columns there are and how wide each is, in pixels. */
internal data class ColumnGrid(
  val count: Int,
  val width: Int,
  val gap: Int
) {
  fun start(column: Int): Int = column * (width + gap)

  companion object {
    /** The columns that fit in [room] pixels, as CSS works them out from a count, a width or both. */
    fun of(
      room: Int,
      count: Int?,
      width: Int?,
      gap: Int
    ): ColumnGrid {
      val fitting = width?.let { (room + gap) / (it + gap).coerceAtLeast(1) } ?: Int.MAX_VALUE
      val columns = minOf(count ?: Int.MAX_VALUE, fitting).coerceAtLeast(1)
      return ColumnGrid(columns, ((room + gap) / columns - gap).coerceAtLeast(0), gap)
    }
  }
}

/** Puts things of these [heights] into columns one after another; no thing is ever cut in two. */
internal class ColumnFill(
  private val heights: List<Int>
) {
  /** The things of each column when none is taller than [most], unless one thing alone is. */
  fun upTo(most: Int): List<IntRange> {
    val columns = mutableListOf<IntRange>()
    var first = 0
    var filled = 0
    heights.forEachIndexed { index, height ->
      val isFull = index > first && filled + height > most
      if (isFull) {
        columns += first until index
        first = index
        filled = 0
      }
      filled += height
    }
    if (heights.isNotEmpty()) {
      columns += first..heights.lastIndex
    }
    return columns
  }

  /** The least height at which everything fits in [count] columns: they are then about as tall as each other. */
  fun balancedHeight(count: Int): Int {
    var height = maxOf(heights.maxOrNull() ?: 0, heights.sum() / count.coerceAtLeast(1))
    var columns = upTo(height)
    var isSpilling = columns.size > count
    while (isSpilling) {
      // The next height that changes anything is the smallest that takes one more thing into some column
      height = columns.dropLast(1).minOf { column -> heights.subList(column.first, column.last + 2).sum() }
      columns = upTo(height)
      isSpilling = columns.size > count
    }
    return height
  }

  fun heightOf(column: IntRange): Int = heights.subList(column.first, column.last + 1).sum()
}
