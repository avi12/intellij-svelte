package com.avi12.intellijsvelte.ui.layout.flex

/** One line with every child's length and thickness known, and where its text stands across it. */
internal class FittedLine(
  private val items: List<FlexItem>,
  private val rules: FlexRules
) {
  private val around =
    items.sumOf { it.marginsAlong } + rules.mainGap * (items.count { !it.isCollapsed } - 1).coerceAtLeast(0)
  private val lengths = rules.main?.let { flexLengths(items, it - around) } ?: items.map { it.length }
  private val crosses =
    items.mapIndexed { index, item ->
      item.crossAt(lengths[index], rules.cross?.let { it - item.crossMargins.total })
    }

  /** How long the line is, from the first margin to the last. */
  val length = lengths.sum() + around
  private val ascents = items.mapIndexed { index, item -> item.ascent(lengths[index], crosses[index]) }
  private val ascent = ascents.maxOfOrNull { it ?: 0 } ?: 0
  private val descent = items.indices.maxOfOrNull { index -> ascents[index]?.let { outerCross(index) - it } ?: 0 } ?: 0

  /** How thick the line is; lines may share what is left across the panel. */
  var thickness =
    rules.cross?.takeIf { !rules.isWrapping }
      ?: maxOf(items.indices.maxOf(::outerCross), ascent + descent)

  private fun outerCross(index: Int) = crosses[index] + items[index].crossMargins.total

  /** Each child's box, the line starting [crossAt] pixels across the panel. */
  fun boxes(crossAt: Int): List<FlexBox> {
    val free = (rules.main ?: length) - length
    val automatic = items.sumOf { it.mainMargins.autoCount }
    val share = (free.toDouble() / automatic).takeIf { automatic > 0 && free > 0 } ?: 0.0
    val spacing = rules.justify.takeIf { share == 0.0 }?.spacing(free, items.count { !it.isCollapsed }) ?: Spacing()
    var at = spacing.before
    return items.mapIndexed { index, item ->
      if (item.isCollapsed) {
        return@mapIndexed FlexBox(at.toInt(), crossAt, 0, 0)
      }
      val start = at + item.mainMargins.beforeWith(share)
      at = start + lengths[index] + item.mainMargins.afterWith(share) + rules.mainGap + spacing.between
      val (cross, thickness) = across(index)
      FlexBox(start.toInt(), crossAt + cross, lengths[index], thickness)
    }
  }

  // Where a child starts across the line, and its size across it
  private fun across(index: Int): Pair<Int, Int> {
    val item = items[index]
    val margins = item.crossMargins
    val room = thickness - margins.total
    val isStretched = item.place == CrossPlace.STRETCH && margins.autoCount == 0
    val size = item.takeIf { isStretched }?.stretchTo?.invoke(lengths[index], room.coerceAtLeast(0)) ?: crosses[index]
    val free = room - size
    val isAutomatic = margins.autoCount > 0 && free > 0
    if (isAutomatic) {
      return margins.beforeWith(free.toDouble() / margins.autoCount).toInt() to size
    }
    return margins.before + offset(item, free, item.ascent(lengths[index], size) ?: 0) to size
  }

  private fun offset(
    item: FlexItem,
    free: Int,
    ownAscent: Int
  ): Int =
    when (item.place) {
      CrossPlace.CENTER -> Packing(Distribution.CENTER, item.isUnsafe).spacing(free, 1).before.toInt()
      CrossPlace.END -> Packing(Distribution.END, item.isUnsafe).spacing(free, 1).before.toInt()
      CrossPlace.BASELINE -> ascent - ownAscent
      CrossPlace.LAST_BASELINE -> thickness - descent - ownAscent
      CrossPlace.START, CrossPlace.STRETCH -> 0
    }
}
