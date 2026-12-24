package com.avi12.intellijsvelte.ui.layout.gaps

import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.gaps.EndInsets
import com.avi12.intellijsvelte.ui.style.gaps.GapInset
import com.avi12.intellijsvelte.ui.style.gaps.GapRule
import com.avi12.intellijsvelte.ui.style.gaps.GapRules
import com.avi12.intellijsvelte.ui.style.length.LengthBasis

/** One line to draw in a gap: the middle of its band, how thick, and between which points along it. */
internal data class GapLine(
  val isBetweenColumns: Boolean,
  val middle: Double,
  val from: Double,
  val to: Double,
  val width: Double,
  val style: String,
  /** The color as the engine wrote it; `currentcolor` is the panel's text. */
  val color: String
)

/** Works out the lines of a panel's gaps from its rules, as CSS Gap Decorations joins, breaks and shortens them. */
internal class GapLines(
  private val rules: GapRules,
  gaps: Gaps,
  /** How long one CSS pixel is. */
  private val pixel: Double
) {
  private val runs = gaps.all.filter { ruleOf(it).isDrawn }.flatMap(GapRuns(rules, gaps.kind)::of)

  /** The lines in the order they are painted. */
  fun all(): List<GapLine> {
    val (columns, rows) = runs.mapNotNull(::lineOf).partition { it.isBetweenColumns }
    return (rows + columns).takeIf { rules.isColumnOnTop } ?: (columns + rows)
  }

  private fun ruleOf(gap: Gap): GapRule = rules.columns.takeIf { gap.isBetweenColumns } ?: rules.rows

  private fun lineOf(run: GapRun): GapLine? {
    val gap = run.gap
    val rule = ruleOf(gap)
    val width = rule.widthAt(gap.index, gap.count) * pixel
    val along = run.along
    val from = along.start + inset(run, rule.start, gap.junctions.getOrNull(run.first - 1))
    val to = along.start + along.length - inset(run, rule.end, gap.junctions.getOrNull(run.last))
    val isSeen = width > 0 && to > from
    return GapLine(
      gap.isBetweenColumns,
      middle = gap.across.start + gap.across.length / 2.0,
      from = from,
      to = to,
      width = width,
      style =
        rule.styles
          .at(gap.index, gap.count)
          ?.stringOrNull()
          .orEmpty(),
      color = rule.colors.at(gap.index, gap.count)?.stringOrNull() ?: CURRENT_COLOR
    ).takeIf { isSeen }
  }

  // How far the line stops short of its end, `junction` being the crossing there or null at the edge of the panel
  private fun inset(
    run: GapRun,
    insets: EndInsets,
    junction: GapJunction?
  ): Double {
    val met = junction?.takeIf { isMet(run, it) }
    val crossed = (junction?.along?.length ?: 0).toDouble()
    return when (val asked = insets.junction.takeIf { met != null } ?: insets.cap) {
      is GapInset.By -> asked.length.on(LengthBasis(crossed, pixel)) ?: 0.0
      GapInset.OverlapJoin -> met?.let { -(crossed + crossingWidth(run.gap, it)) / 2 } ?: 0.0
    }
  }

  private fun crossingWidth(
    gap: Gap,
    junction: GapJunction
  ): Double {
    val other = rules.rows.takeIf { gap.isBetweenColumns } ?: rules.columns
    return other.widthAt(junction.crossing, junction.crossingCount) * pixel
  }

  // Whether another line ends or passes at this crossing
  private fun isMet(
    run: GapRun,
    junction: GapJunction
  ): Boolean {
    val crossing = run.gap.areaOf(junction.along).apply { grow(1, 1) }
    return runs.any { it !== run && it.area.intersects(crossing) }
  }

  private companion object {
    const val CURRENT_COLOR = "currentcolor"
  }
}
