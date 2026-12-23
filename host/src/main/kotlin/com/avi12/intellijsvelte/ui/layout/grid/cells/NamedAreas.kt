package com.avi12.intellijsvelte.ui.layout.grid.cells

/** The lines `grid-template-areas` names: `head-start` and `head-end` around the cells called `head`. */
internal class NamedAreas(
  rows: List<List<String>>
) {
  /** The named lines of one axis, and how many tracks the areas need on it. */
  data class Axis(
    val lines: List<Pair<String, Int>> = emptyList(),
    val count: Int = 0
  )

  private val cells =
    rows
      .flatMapIndexed { row, names -> names.mapIndexed { column, name -> Named(name, column, row) } }
      .filterNot { it.isEmpty }
  val columns = Axis(linesOf { it.column }, rows.maxOfOrNull { it.size } ?: 0)
  val rows = Axis(linesOf { it.row }, rows.size)

  private fun linesOf(index: (Named) -> Int): List<Pair<String, Int>> =
    cells.groupBy { it.name }.flatMap { (name, spots) ->
      listOf("$name$START" to spots.minOf(index), "$name$END" to spots.maxOf(index) + 1)
    }

  private data class Named(
    val name: String,
    val column: Int,
    val row: Int
  ) {
    val isEmpty: Boolean
      get() = name.all { it == '.' }
  }

  companion object {
    const val START = "-start"
    const val END = "-end"
  }
}
