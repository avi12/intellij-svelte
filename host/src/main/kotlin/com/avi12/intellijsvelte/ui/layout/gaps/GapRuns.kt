package com.avi12.intellijsvelte.ui.layout.gaps

import com.avi12.intellijsvelte.ui.layout.grid.Stretch
import com.avi12.intellijsvelte.ui.style.gaps.GapBreak
import com.avi12.intellijsvelte.ui.style.gaps.GapRules
import com.avi12.intellijsvelte.ui.style.gaps.GapVisibility
import java.awt.Rectangle

/** Some segments of a gap drawn as one line, from the first to the last of them. */
internal class GapRun(
  val gap: Gap,
  val first: Int,
  val last: Int
) {
  val along: Stretch
    get() {
      val start = gap.segments[first].along.start
      val end = gap.segments[last].along
      return Stretch(start, end.start + end.length - start)
    }

  /** The part of its gap the line is in. */
  val area: Rectangle
    get() = gap.areaOf(along)
}

/** A stretch of the gap with its whole width, a pixel long and wide at least. */
internal fun Gap.areaOf(stretch: Stretch): Rectangle {
  val thickness = maxOf(across.length, 1)
  val length = maxOf(stretch.length, 1)
  return Rectangle(across.start, stretch.start, thickness, length).takeIf { isBetweenColumns }
    ?: Rectangle(stretch.start, across.start, length, thickness)
}

/** Joins the segments of each gap into lines, and leaves out what is beside cells the lines are not to be seen beside. */
internal class GapRuns(
  private val rules: GapRules,
  private val kind: GapKind
) {
  fun of(gap: Gap): List<GapRun> = joined(gap).flatMap { seen(gap, it) }

  private fun ruleOf(gap: Gap) = rules.columns.takeIf { gap.isBetweenColumns } ?: rules.rows

  private fun breakOf(gap: Gap): GapBreak {
    val normal =
      when (kind) {
        GapKind.GRID -> GapBreak.NORMAL
        GapKind.FLEX -> GapBreak.NONE
        GapKind.COLUMNS -> GapBreak.INTERSECTION.takeIf { gap.isBetweenColumns } ?: GapBreak.NONE
      }
    return ruleOf(gap).breaks.takeUnless { it == GapBreak.NORMAL } ?: normal
  }

  // Which segments run on into the next: always, but for a child in the way, or only past children on both sides
  private fun joined(gap: Gap): List<IntRange> {
    val breaks = breakOf(gap)
    val isUnbroken = breaks == GapBreak.NONE
    val open = gap.segments.indices.filterNot { gap.segments[it].isCovered }
    if (isUnbroken) {
      return listOf(gap.segments.indices)
    }

    fun isJoined(index: Int): Boolean {
      val crossing = gap.junctions.getOrNull(index) ?: return false
      val isPassed = breaks == GapBreak.NORMAL || crossing.isFlanked
      return index + 1 in open && isPassed && !crossing.isCovered
    }
    val starts = open.filterNot { it - 1 in open && isJoined(it - 1) }
    return starts.map { start -> start..runFrom(start, ::isJoined) }
  }

  // Of a joined line, the stretches beside the cells it is to be seen beside
  private fun seen(
    gap: Gap,
    range: IntRange
  ): List<GapRun> {
    val visible = range.filter { isVisible(gap, gap.segments[it]) }
    return visible.filterNot { it - 1 in visible }.map { start ->
      GapRun(gap, start, runFrom(start) { it + 1 in visible })
    }
  }

  private fun runFrom(
    start: Int,
    isGoingOn: (Int) -> Boolean
  ): Int = generateSequence(start) { index -> (index + 1).takeIf { isGoingOn(index) } }.last()

  private fun isVisible(
    gap: Gap,
    segment: GapSegment
  ): Boolean {
    val isBesideContent = kind == GapKind.COLUMNS && gap.isBetweenColumns
    val normal = GapVisibility.BETWEEN.takeIf { isBesideContent } ?: GapVisibility.ALL
    val asked = ruleOf(gap).visibility.takeUnless { it == GapVisibility.NORMAL || kind == GapKind.FLEX }
    return when (asked ?: normal) {
      GapVisibility.AROUND -> segment.hasBefore || segment.hasAfter
      GapVisibility.BETWEEN -> segment.hasBefore && segment.hasAfter
      else -> true
    }
  }
}
