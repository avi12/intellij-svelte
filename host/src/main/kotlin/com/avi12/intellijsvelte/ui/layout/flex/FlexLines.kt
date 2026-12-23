package com.avi12.intellijsvelte.ui.layout.flex

/** Which children stand on each line. */
internal object FlexLines {
  /** A line always has one child, however little room there is. */
  fun of(
    items: List<FlexItem>,
    rules: FlexRules
  ): List<IntRange> {
    val room = rules.main?.takeIf { rules.isWrapping } ?: return listOf(items.indices)
    val lines = broken(items, rules.mainGap, room)
    return lines.takeIf { !rules.wrap.isBalanced } ?: balanced(items, rules.mainGap, room, lines.size)
  }

  // The least room that still gives as many lines makes them as even as they get
  private fun balanced(
    items: List<FlexItem>,
    gap: Int,
    room: Int,
    count: Int
  ): List<IntRange> {
    var tooLittle = 0
    var enough = room
    var isFound = room <= 1
    while (!isFound) {
      val middle = (tooLittle + enough) / 2
      val isEnough = broken(items, gap, middle).size <= count
      if (isEnough) {
        enough = middle
      } else {
        tooLittle = middle
      }
      isFound = enough - tooLittle <= 1
    }
    return broken(items, gap, enough)
  }

  private fun broken(
    items: List<FlexItem>,
    gap: Int,
    room: Int
  ): List<IntRange> {
    val lines = mutableListOf<IntRange>()
    var start = 0
    var used = 0
    items.forEachIndexed { index, item ->
      val length = item.length + item.marginsAlong
      val needed = used + length + (gap.takeIf { index > start } ?: 0)
      val isPastEdge = index > start && needed > room
      if (isPastEdge) {
        lines += start until index
        start = index
      }
      used = length.takeIf { isPastEdge } ?: needed
    }
    return lines + listOf(start until items.size)
  }

  /** The children without the outer margins the panel takes off what stands at its edges. */
  fun trimmed(
    items: List<FlexItem>,
    lines: List<IntRange>,
    trim: Trim
  ): List<FlexItem> =
    lines.flatMapIndexed { row, line ->
      val isFirstLine = row == 0
      val isLastLine = row == lines.lastIndex
      line.map { index ->
        val item = items[index]
        item.copy(
          mainMargins =
            item.mainMargins.without(trim.isMainBefore && index == line.first, trim.isMainAfter && index == line.last),
          crossMargins =
            item.crossMargins.without(trim.isCrossBefore && isFirstLine, trim.isCrossAfter && isLastLine)
        )
      }
    }
}
