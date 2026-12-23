package com.avi12.intellijsvelte.ui.layout.grid

import com.avi12.intellijsvelte.ui.layout.flex.AxisMargins
import com.avi12.intellijsvelte.ui.layout.flex.CrossPlace
import com.avi12.intellijsvelte.ui.layout.isAutomatic

/** Some pixels of one axis. */
internal data class Stretch(
  val start: Int,
  val length: Int
)

/** How a box goes into its cell along one axis. */
internal data class CellFit(
  val place: CrossPlace,
  val margins: AxisMargins,
  /** The size its style gives it, or null when it may fill the cell. */
  val set: Int?,
  /** What its content asks for in the cell. */
  val natural: Int,
  /** Holds a length between the least and the most the style allows. */
  val hold: (Int) -> Int,
  val isUnsafe: Boolean = false,
  /** How far below the start its line of text has to begin to stand on the row's. */
  val shift: Int = 0
) {
  /** Where the box goes in [cell]: automatic margins take what is left first, then the alignment does. */
  fun into(cell: Stretch): Stretch {
    val room = (cell.length - margins.total).coerceAtLeast(0)
    val isFilling = place == CrossPlace.STRETCH && set == null && !margins.isAutomatic
    val length =
      hold(
        set ?: when {
          isFilling -> room
          else -> natural
        }
      ).coerceAtLeast(0)
    val free = cell.length - margins.total - length
    return Stretch(cell.start + margins.before + offset(free), length)
  }

  private fun offset(free: Int): Int {
    val isTakenByMargins = margins.isAutomatic && free > 0
    if (isTakenByMargins) {
      return when {
        margins.isBeforeAuto && margins.isAfterAuto -> free / 2
        margins.isBeforeAuto -> free
        else -> 0
      }
    }
    val isHeld = free < 0 && !isUnsafe
    return when {
      place == CrossPlace.BASELINE -> shift
      place == CrossPlace.LAST_BASELINE -> free - shift
      isHeld -> 0
      place == CrossPlace.CENTER -> free / 2
      place == CrossPlace.END -> free
      else -> 0
    }
  }
}
