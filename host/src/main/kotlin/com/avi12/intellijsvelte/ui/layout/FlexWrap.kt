package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.ui.style.Alignment

/** What one child of a wrapping flex panel asks, along the panel's direction (main) and across it (cross). */
internal data class WrapItem(
  val main: Int,
  val cross: Int,
  val mainMargins: Pair<Int, Int> = 0 to 0,
  val crossMargins: Pair<Int, Int> = 0 to 0,
  val grow: Double = 0.0,
  val align: Alignment = Alignment.STRETCH
) {
  val outerMain: Int
    get() = main + mainMargins.first + mainMargins.second

  val outerCross: Int
    get() = cross + crossMargins.first + crossMargins.second
}

/** Where a child goes: its start and size along the main axis and across it, from the content's corner. */
internal data class WrapBox(
  val main: Int,
  val cross: Int,
  val mainSize: Int,
  val crossSize: Int
)

/** How the panel wraps: the room along its direction, its gaps and how it packs and aligns. */
internal data class WrapRules(
  val available: Int,
  val mainGap: Int = 0,
  val crossGap: Int = 0,
  val justify: Alignment = Alignment.START,
  val isReverse: Boolean = false
)

internal data class Wrapped(
  val boxes: List<WrapBox>,
  val mainExtent: Int,
  val crossExtent: Int
)

/**
 * `flex-wrap`: children go on a line until the next would pass the panel's edge, then a new line starts. Each line
 * shares its spare room by `flex-grow` or packs by `justify-content`, and is as thick as its thickest child, across
 * which each child sits by `align-self`/`align-items`. `wrap-reverse` stacks the lines from the far side.
 */
internal object FlexWrap {
  /** Where a line starts across the panel, and how thick it is. */
  private data class LineSlot(
    val at: Int,
    val thickness: Int
  )

  fun lines(
    items: List<WrapItem>,
    rules: WrapRules
  ): List<IntRange> {
    val lines = mutableListOf<IntRange>()
    var start = 0
    var used = 0
    items.forEachIndexed { index, item ->
      val isFirst = index == start
      val needed = item.outerMain + (rules.mainGap.takeIf { !isFirst } ?: 0)
      val isPastEdge = !isFirst && used + needed > rules.available
      if (isPastEdge) {
        lines += start until index
        start = index
        used = item.outerMain
        return@forEachIndexed
      }
      used += needed
    }
    if (items.isNotEmpty()) {
      lines += start until items.size
    }
    return lines
  }

  fun place(
    items: List<WrapItem>,
    rules: WrapRules
  ): Wrapped {
    val lines = lines(items, rules)
    val boxes = arrayOfNulls<WrapBox>(items.size)
    var crossAt = 0
    var mainExtent = 0
    val ordered = lines.reversed().takeIf { rules.isReverse } ?: lines
    for (line in ordered) {
      val thickness = line.maxOf { items[it].outerCross }
      mainExtent = maxOf(mainExtent, placeLine(items, line, rules, LineSlot(crossAt, thickness), boxes))
      crossAt += thickness + rules.crossGap
    }
    val crossExtent = (crossAt - rules.crossGap).coerceAtLeast(0)
    return Wrapped(boxes.filterNotNull(), mainExtent, crossExtent)
  }

  // Returns how long the line is
  private fun placeLine(
    items: List<WrapItem>,
    line: IntRange,
    rules: WrapRules,
    slot: LineSlot,
    boxes: Array<WrapBox?>
  ): Int {
    val (crossAt, thickness) = slot
    val natural = line.sumOf { items[it].outerMain } + rules.mainGap * (line.count() - 1)
    val spare = (rules.available - natural).coerceAtLeast(0).takeIf { rules.available < Int.MAX_VALUE } ?: 0
    val growth = line.sumOf { items[it].grow }
    var mainAt = startOf(rules.justify, spare.takeIf { growth <= 0 } ?: 0)
    for (index in line) {
      val item = items[index]
      val extra = (spare * item.grow / growth).toInt().takeIf { growth > 0 } ?: 0
      val room = thickness - item.crossMargins.first - item.crossMargins.second
      val crossSize = room.takeIf { item.align == Alignment.STRETCH } ?: minOf(item.cross, room)
      boxes[index] =
        WrapBox(
          main = mainAt + item.mainMargins.first,
          cross = crossAt + item.crossMargins.first + startOf(item.align, room - crossSize),
          mainSize = item.main + extra,
          crossSize = crossSize
        )
      mainAt += item.outerMain + extra + rules.mainGap
    }
    return natural + (spare.takeIf { growth > 0 } ?: 0)
  }

  private fun startOf(
    alignment: Alignment,
    spare: Int
  ): Int =
    when (alignment) {
      Alignment.CENTER -> spare / 2
      Alignment.END -> spare
      else -> 0
    }
}
