package com.avi12.intellijsvelte.ui.text.lines

// What adding the widths of parts may differ from the width of the whole
private const val ROUNDING = 0.01

/** A line with the room it was filled in: below the lines before it and beside what floats there. */
internal data class FreeLine(
  val span: LineSpan,
  val top: Double,
  val insets: SideInsets,
  val room: LineRoom
)

/**
 * Fills a text from the top down, each line in the room that is free at its height, and further down where not even a
 * word fits. Lines that are to be about as long as each other are not evened out here, as in a browser.
 */
internal class FreeLines(
  private val length: Int,
  private val maker: LineMaker,
  private val free: FreeRoom,
  private val width: Double,
  /** How tall a line is before anything in it is known. */
  private val usual: Double,
  /** How much of the first line is above the box, for `text-box-trim`. */
  private val above: Double
) {
  /** The lines from [top] on, at most [most] of them; [place] puts one in its place and so says how tall it is. */
  fun fill(
    top: Double,
    most: Int,
    place: (FreeLine) -> PlacedLine
  ): List<PlacedLine> {
    val lines = ArrayList<PlacedLine>()
    var isDone = false
    while (!isDone) {
      val before = lines.lastOrNull()
      val line = next(lines, before?.let { it.top + it.height } ?: top)
      val isEnd = line.span.end >= length
      isDone = isEnd || lines.size + 1 == most
      lines.add(place(line.copy(room = line.room.copy(isLast = isDone, end = LineEnd(null, isDone && !isEnd)))))
    }
    return lines
  }

  private fun next(
    lines: List<PlacedLine>,
    from: Double
  ): FreeLine {
    val tried =
      generateSequence(
        from
      ) { top -> free.nextBelow(top - above)?.let { it + above } }.map { lineAt(lines, it) }
    return tried.firstOrNull(::isFitting) ?: tried.last()
  }

  private fun lineAt(
    lines: List<PlacedLine>,
    top: Double
  ): FreeLine {
    val before = lines.lastOrNull()?.span
    val insets = free.insetsAt(top - above, usual)
    val indent = maker.indentOf(lines.size, before?.isForced == true)
    val room = LineRoom(width - insets.total, indent, lines.isEmpty(), isLast = false, LineEnd(null, isCut = false))
    val hyphens = lines.takeLastWhile { it.span.isHyphenated }.size
    return FreeLine(maker.lineFrom(before?.end ?: 0, room.inner, hyphens), top, insets, room)
  }

  // Where nothing floats there is no more room further down
  private fun isFitting(line: FreeLine): Boolean =
    line.insets.total <= 0 || maker.widthOf(line.span.start, line.span.end) <= line.room.inner + ROUNDING
}
