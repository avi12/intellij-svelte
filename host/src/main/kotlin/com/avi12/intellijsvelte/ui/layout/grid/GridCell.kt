package com.avi12.intellijsvelte.ui.layout.grid

import com.avi12.intellijsvelte.ui.layout.ChildBox
import com.avi12.intellijsvelte.ui.layout.LayoutItem
import com.avi12.intellijsvelte.ui.layout.Measures
import com.avi12.intellijsvelte.ui.layout.Room
import com.avi12.intellijsvelte.ui.layout.flex.CrossPlace
import com.avi12.intellijsvelte.ui.layout.flex.FlowAxis
import com.avi12.intellijsvelte.ui.layout.flex.placeOf
import com.avi12.intellijsvelte.ui.layout.grid.cells.TrackSpan
import com.avi12.intellijsvelte.ui.style.OverflowSafety
import com.avi12.intellijsvelte.ui.style.Style

/** The room of one child along both axes; [down] is null until the rows have a size. */
internal class CellRoom(
  val across: Stretch,
  val down: Stretch?,
  val rows: TrackSpan
)

/** One child in the columns and the rows it is in, with the sides of its margins the grid takes off. */
internal class GridCell(
  private val panel: Style,
  private val item: LayoutItem,
  private val room: CellRoom,
  trim: MarginTrim,
  private val measures: Measures
) {
  val box = ChildBox(item, Room(room.across.length, room.down?.length), measures)
  private val horizontal = trim.across(box.horizontal)
  val vertical = trim.down(box.vertical)
  private val justify = item.style.alignment.justifySelf ?: panel.alignment.justifyItems
  private val align = item.style.alignment.alignSelf ?: panel.alignment.alignItems
  val place: CrossPlace = placeOf(align, FlowAxis(isInline = false))

  /** The side of a row a line of text is measured from, and the row that side is of. */
  val textRow: Pair<CrossPlace, Int>
    get() = place to (room.rows.end.takeIf { place == CrossPlace.LAST_BASELINE } ?: room.rows.first)

  fun across(): Stretch {
    val axis = FlowAxis(isInline = true, isRightToLeft = panel.box.isRightToLeft)
    val asked = placeOf(justify, axis, item.style.box.isRightToLeft)
    val free = (room.across.length - horizontal.total).coerceAtLeast(0)
    return CellFit(
      // A baseline is read along rows alone
      place = asked.takeUnless { it == CrossPlace.BASELINE || it == CrossPlace.LAST_BASELINE } ?: CrossPlace.START,
      margins = horizontal,
      set = box.setWidth(),
      natural = minOf(box.naturalWidth(), free),
      hold = box.widthLimits()::holdAcross,
      isUnsafe = justify.safety == OverflowSafety.UNSAFE
    ).into(room.across)
  }

  fun down(
    width: Int,
    shift: Int
  ): Stretch {
    val cell = room.down ?: Stretch(0, 0)
    val free = (cell.length - vertical.total).coerceAtLeast(0)
    return CellFit(
      place = place,
      margins = vertical,
      set = box.setHeight(width),
      natural = minOf(box.naturalHeight(width), free),
      hold = box.heightLimits(width)::holdAcross,
      isUnsafe = align.safety == OverflowSafety.UNSAFE,
      shift = shift
    ).into(cell)
  }

  /** How far the child's line of text is from the side of its row it is measured from, its margin included. */
  fun baseline(width: Int): Int? {
    val isLast = place == CrossPlace.LAST_BASELINE
    val isAsked = isLast || place == CrossPlace.BASELINE
    if (!isAsked) {
      return null
    }
    val length = box.heightLimits(width).holdAcross(box.setHeight(width) ?: box.naturalHeight(width))
    val below = measures.baselineOf(item.component, width, length, isLast) ?: return null
    return (length - below + vertical.after).takeIf { isLast } ?: (below + vertical.before)
  }
}

/** How far each child moves for the lines of text of a row to stand on one another's. */
internal fun baselineShifts(cells: List<GridCell>): List<Int> {
  val baselines = cells.map { it.baseline(it.across().length) }
  return cells.mapIndexed { index, cell ->
    val own = baselines[index] ?: return@mapIndexed 0
    val shared = cells.indices.filter { cells[it].textRow == cell.textRow }.maxOf { baselines[it] ?: own }
    shared - own
  }
}
