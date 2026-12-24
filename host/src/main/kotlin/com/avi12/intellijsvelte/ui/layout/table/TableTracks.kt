package com.avi12.intellijsvelte.ui.layout.table

/** The columns, or the rows, of a table: how long each is, and the space at its edges and between them, in pixels. */
internal class TableTracks(
  private val lengths: List<Int>,
  private val edge: Int,
  /** Below zero where neighbours share the border between them. */
  private val between: Int
) {
  val total: Int = around(lengths.size, edge, between) + lengths.sum()

  fun lengthOf(index: Int): Int = lengths[index]

  fun startOf(index: Int): Int = edge + lengths.take(index).sum() + between * index

  companion object {
    /** What [count] tracks take beside their own lengths. */
    fun around(
      count: Int,
      edge: Int,
      between: Int
    ): Int = (edge * 2 + between * (count - 1)).takeIf { count > 0 } ?: 0
  }
}
