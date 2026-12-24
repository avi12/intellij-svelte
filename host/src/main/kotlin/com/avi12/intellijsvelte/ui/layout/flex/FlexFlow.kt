package com.avi12.intellijsvelte.ui.layout.flex

/**
 * CSS's flex layout over plain numbers: children go on lines, each line's children grow or shrink to fill it, the
 * lines stack across the panel, and each child sits in its line. It works in the direction things flow; only the last
 * step turns a flow that starts at the far edge around.
 */
internal object FlexFlow {
  fun place(
    items: List<FlexItem>,
    rules: FlexRules
  ): FlexPlaces {
    if (items.isEmpty()) {
      return FlexPlaces(emptyList(), 0, 0)
    }
    val ranges = FlexLines.of(items, rules)
    val trimmed = items.takeIf { rules.trim == Trim() } ?: FlexLines.trimmed(items, ranges, rules.trim)
    val lines = ranges.map { FittedLine(trimmed.slice(it), rules) }
    val between = rules.crossGap * (lines.size - 1)
    stretch(lines, rules, between)
    val used = lines.sumOf { it.thickness } + between
    val spacing = rules.lines.spacing((rules.cross ?: used) - used, lines.size)
    val longest = lines.maxOf { it.length }
    val starts =
      lines.runningFold(
        spacing.before
      ) { at, line -> at + line.thickness + rules.crossGap + spacing.between }
    val boxes = lines.flatMapIndexed { index, line -> line.boxes(starts[index].toInt()) }
    val main = rules.main ?: longest
    val cross = rules.cross ?: used
    val places =
      ranges.mapIndexed { index, range ->
        val start = starts[index].toInt()
        val thickness = lines[index].thickness
        FlexLine(range, (cross - start - thickness).takeIf { rules.isCrossFlipped } ?: start, thickness)
      }
    return FlexPlaces(boxes.map { turned(it, rules, main, cross) }, longest, used, places)
  }

  // Lines share what is left across the panel, unless they are packed somewhere
  private fun stretch(
    lines: List<FittedLine>,
    rules: FlexRules,
    between: Int
  ) {
    val isStretched = rules.isWrapping && rules.lines.distribution == Distribution.STRETCH
    val spare = (rules.cross ?: 0) - between - lines.sumOf { it.thickness }
    val isShared = isStretched && spare > 0
    if (isShared) {
      val shares = wholePixels(lines.map { spare.toDouble() / lines.size })
      lines.forEachIndexed { index, line -> line.thickness += shares[index] }
    }
  }

  private fun turned(
    box: FlexBox,
    rules: FlexRules,
    main: Int,
    cross: Int
  ): FlexBox =
    box.copy(
      main = (main - box.main - box.mainSize).takeIf { rules.isMainFlipped } ?: box.main,
      cross = (cross - box.cross - box.crossSize).takeIf { rules.isCrossFlipped } ?: box.cross
    )
}
