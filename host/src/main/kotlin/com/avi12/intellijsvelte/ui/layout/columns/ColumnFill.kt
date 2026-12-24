package com.avi12.intellijsvelte.ui.layout.columns

import com.avi12.intellijsvelte.ui.style.columns.ColumnBreak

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
  private val heights: List<Int>,
  /** What stands between each thing and the next one. */
  private val joints: List<ColumnBreak> = emptyList()
) {
  private fun breakBefore(index: Int) = joints.getOrNull(index - 1) ?: ColumnBreak.FREE

  /** The things of each column when none is taller than [most], unless one thing alone is. */
  fun upTo(most: Int): List<IntRange> {
    val columns = mutableListOf<IntRange>()
    var first = 0
    var isLeft = heights.isNotEmpty()
    while (isLeft) {
      val next = endOf(first, most)
      columns += first until next
      first = next
      isLeft = first in heights.indices
    }
    return columns
  }

  // The first thing of the next column
  private fun endOf(
    first: Int,
    most: Int
  ): Int {
    val asked = (first + 1..heights.lastIndex).firstOrNull { breakBefore(it) == ColumnBreak.FORCED } ?: heights.size
    val full = (first + 1 until asked).firstOrNull { heightOf(first..it) > most } ?: return asked
    // Things to be kept together move on together, unless they are all the column has
    return (full downTo first + 1).firstOrNull { breakBefore(it) != ColumnBreak.AVOIDED } ?: full
  }

  /** The least height at which everything fits in [count] columns: they are then about as tall as each other. */
  fun balancedHeight(count: Int): Int {
    var height = maxOf(heights.maxOrNull() ?: 0, heights.sum() / count.coerceAtLeast(1))
    var columns = upTo(height)
    var isSpilling = columns.size > count
    while (isSpilling) {
      // The next height that changes anything is the smallest that takes one more thing into some column
      val taller = columns.flatMap { column -> sumsFrom(column.first) }.filter { it > height }
      height = taller.minOrNull() ?: return height
      columns = upTo(height)
      isSpilling = columns.size > count
    }
    return height
  }

  private fun sumsFrom(first: Int): List<Int> =
    (first..heights.lastIndex)
      .takeWhile { it == first || breakBefore(it) != ColumnBreak.FORCED }
      .runningFold(0) { sum, index -> sum + heights[index] }

  private fun heightOf(things: IntRange): Int = heights.subList(things.first, things.last + 1).sum()
}
