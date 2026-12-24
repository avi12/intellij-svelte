package com.avi12.intellijsvelte.ui.text.lines

import com.avi12.intellijsvelte.ui.style.text.LineAlign
import com.avi12.intellijsvelte.ui.style.text.LineRules
import java.text.Bidi
import kotlin.math.abs

/** Puts the atoms of a line beside each other: in the order they are read, aligned, and spread where it is justified. */
internal class LinePlacer(
  private val text: String,
  private val atoms: Atoms,
  private val rules: LineRules,
  align: LineAlign,
  private val isRightToLeft: Boolean
) {
  private val spread = LineSpread(text, rules, align, isRightToLeft)
  private val hanging = LineHang(text, atoms, rules)

  fun place(
    span: LineSpan,
    visibleEnd: Int,
    room: LineRoom
  ): LinePieces {
    val mark = room.end.mark ?: rules.hyphenation.mark.takeIf { span.isHyphenated }
    val end = cutEnd(span.start, visibleEnd, room).takeIf { room.end.isCut } ?: visibleEnd
    val logical = atoms.of(span.start, end)
    val hang = hanging.of(logical, room)
    val placedMark = mark?.takeIf { it.isNotEmpty() }?.let { markOf(it, logical) }
    val markWidth = placedMark?.width ?: 0.0
    val natural = widthOf(logical) + markWidth
    val growing = spread.growing(logical, span, room)
    val spare = (room.inner - natural + hang.total).coerceAtLeast(0.0)
    val extra = spare / growing.size.coerceAtLeast(1)
    val width = natural + extra * growing.size
    val hungLeft = hang.atEnd.takeIf { isRightToLeft } ?: hang.atStart
    val left = spread.leftOf(room, width - hang.total) - hungLeft
    val markLeft = left.takeIf { isRightToLeft } ?: (left + width - markWidth)
    val lettersLeft = left + (markWidth.takeIf { isRightToLeft } ?: 0.0)
    val pieces = row(logical, lettersLeft, growing, extra) + listOfNotNull(placedMark?.movedTo(markLeft))
    return LinePieces(pieces, left, width)
  }

  private fun widthOf(logical: List<Atom>): Double {
    var width = -trimOf(logical)
    logical.forEachIndexed { index, atom ->
      val before = logical.getOrNull(index - 1)
      width += before?.let { atoms.gapBetween(it, atom) } ?: 0.0
      width += atoms.widthOf(atom, width)
    }
    return width
  }

  private fun trimOf(logical: List<Atom>) = logical.firstOrNull()?.let(atoms::trimAtStart) ?: 0.0

  // From the left, whichever way each atom is read
  private fun row(
    logical: List<Atom>,
    from: Double,
    growing: Set<Int>,
    extra: Double
  ): List<PlacedPiece> {
    val pieces = ArrayList<PlacedPiece>()
    var left = from - trimOf(logical)
    var last: Int? = null
    for (index in visualOrder(logical)) {
      left += last?.let { between(logical, it, index) } ?: 0.0
      val width = atoms.widthOf(logical[index], left - from) + (extra.takeIf { index in growing } ?: 0.0)
      pieces.add(piece(logical[index], left, width))
      left += width
      last = index
    }
    return pieces
  }

  // A gap is of two atoms beside each other in the text, whichever is on the left
  private fun between(
    logical: List<Atom>,
    left: Int,
    right: Int
  ): Double {
    val isNeighbor = abs(left - right) == 1
    return logical
      .slice(minOf(left, right)..maxOf(left, right))
      .takeIf { isNeighbor }
      ?.let { (first, second) -> atoms.gapBetween(first, second) } ?: 0.0
  }

  private fun visualOrder(logical: List<Atom>): List<Int> {
    if (logical.isEmpty()) {
      return emptyList()
    }
    val order = Array(logical.size) { it }
    val levels = ByteArray(logical.size) { atoms.levelOf(logical[it].start) }
    Bidi.reorderVisually(levels, 0, order, 0, logical.size)
    return order.toList()
  }

  private fun piece(
    atom: Atom,
    left: Double,
    width: Double
  ): PlacedPiece {
    val isDrawn = atom.look.picture == null && text[atom.start] !in "\t\n"
    return PlacedPiece(
      look = atom.look,
      left = left,
      width = width,
      layout = atom.takeIf { isDrawn }?.let(atoms::layoutOf),
      letters = atom.start until atom.end,
      isUpright = atom.isUpright
    )
  }

  private fun markOf(
    mark: String,
    logical: List<Atom>
  ): PlacedPiece {
    val look = (logical.lastOrNull() ?: atoms.of(0, 1).first()).look
    val layout = atoms.layoutOf(mark, look, isRightToLeft)
    return PlacedPiece(look, 0.0, layout.advance.toDouble(), layout, IntRange.EMPTY)
  }

  private fun PlacedPiece.movedTo(left: Double) = PlacedPiece(look, left, width, layout, letters, isUpright)

  // How much of the line is left once its mark has room
  private fun cutEnd(
    start: Int,
    end: Int,
    room: LineRoom
  ): Int {
    val mark = room.end.mark?.takeIf { it.isNotEmpty() }
    val most = room.inner - (mark?.let { markOf(it, atoms.of(start, end)).width } ?: 0.0)
    val fitting = (start..end).toList().binarySearch { atoms.widthOf(start, it, 0.0).compareTo(most) }
    // Between two places, the search gives the one after, as a number below zero
    val last = start + (fitting.takeIf { it >= 0 } ?: (-fitting - 2))
    val isInsidePair = last in 1 until text.length && text[last].isLowSurrogate()
    return (last - 1).takeIf { isInsidePair } ?: last.coerceAtLeast(start)
  }
}
