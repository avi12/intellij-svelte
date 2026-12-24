package com.avi12.intellijsvelte.ui.text.lines

import com.avi12.intellijsvelte.ui.style.text.LineRules

/** How much of a line stands outside it, at its start and at its end. */
internal data class Hang(
  val atStart: Double = 0.0,
  val atEnd: Double = 0.0
) {
  val total: Double
    get() = atStart + atEnd
}

/** `hanging-punctuation`: the marks that stand outside a line and take none of its room. */
internal class LineHang(
  private val text: String,
  private val atoms: Atoms,
  rules: LineRules
) {
  private val hung = rules.hanging
  private val isStopHung = "force-end" in hung || "allow-end" in hung

  fun of(
    logical: List<Atom>,
    room: LineRoom
  ): Hang {
    val isUnhung = hung.isEmpty() || logical.isEmpty()
    if (isUnhung) {
      return Hang()
    }
    val first = logical.first()
    val last = logical.last()
    val end = text[last.end - 1]
    val isStart = "first" in hung && room.isFirst && Characters.isOpening(text[first.start])
    val isClosing = "last" in hung && room.isLast && Characters.isClosing(end)
    val isEnd = isClosing || (isStopHung && Characters.isStop(end))
    return Hang(
      atStart = widthOf(first, first.start).takeIf { isStart } ?: 0.0,
      atEnd = widthOf(last, last.end - 1).takeIf { isEnd } ?: 0.0
    )
  }

  private fun widthOf(
    atom: Atom,
    index: Int
  ): Double = atoms.layoutOf(text.substring(index, index + 1), atom.look, atom.isRightToLeft).advance.toDouble()
}
