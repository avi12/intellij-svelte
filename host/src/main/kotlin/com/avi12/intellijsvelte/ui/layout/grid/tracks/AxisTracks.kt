package com.avi12.intellijsvelte.ui.layout.grid.tracks

import com.avi12.intellijsvelte.ui.layout.flex.Packing
import com.avi12.intellijsvelte.ui.layout.grid.Stretch
import com.avi12.intellijsvelte.ui.layout.grid.cells.TrackSpan
import kotlin.math.roundToInt

/** Where every track of one axis is, in pixels from the start of the grid's content. */
internal data class AxisTracks(
  val starts: List<Int>,
  val ends: List<Int>
) {
  fun start(span: TrackSpan): Int = starts.getOrElse(span.first) { ends.lastOrNull() ?: 0 }

  fun length(span: TrackSpan): Int =
    (
      ends.getOrElse(span.end - 1) {
        ends.lastOrNull() ?: 0
      } - start(span)
    ).coerceAtLeast(0)

  fun stretch(span: TrackSpan) = Stretch(start(span), length(span))

  /** How long the tracks are with the gaps between them. */
  val extent: Int
    get() = (ends.lastOrNull() ?: 0) - (starts.firstOrNull() ?: 0)

  /**
   * The tracks of [span] as a box on them sees them, from inside what it keeps [before] and [after] itself, with
   * [extraGap] pixels more between each two.
   */
  fun of(
    span: TrackSpan,
    before: Int,
    after: Int,
    extraGap: Int
  ): AxisTracks {
    val origin = start(span) + before
    val length = (length(span) - before - after).coerceAtLeast(0)
    val last = span.count - 1
    return AxisTracks(
      List(span.count) { index ->
        val own = starts.getOrElse(span.first + index) { origin } - origin + (extraGap - extraGap / 2)
        own.takeIf { index > 0 }?.coerceIn(0, length) ?: 0
      },
      List(span.count) { index ->
        val own = ends.getOrElse(span.first + index) { origin } - origin - extraGap / 2
        own.takeIf { index < last }?.coerceIn(0, length) ?: length
      }
    )
  }

  companion object {
    /** Lays tracks of [sizes] out one after another, and shares what is left of the room as [packing] says. */
    fun laidOut(
      sizes: List<Double>,
      room: AxisRoom,
      closed: Set<Int> = emptySet(),
      packing: Packing = Packing()
    ): AxisTracks {
      val open = sizes.size - closed.size
      val used = sizes.sum() + room.gap * (open - 1).coerceAtLeast(0)
      val spacing = packing.spacing(((room.room ?: used) - used).roundToInt(), open.coerceAtLeast(1))
      var position = spacing.before
      val starts = mutableListOf<Int>()
      val ends = mutableListOf<Int>()
      sizes.forEachIndexed { index, size ->
        starts += position.roundToInt()
        ends += (position + size).roundToInt()
        position += size
        val isOpen = index !in closed
        if (isOpen) {
          position += room.gap + spacing.between
        }
      }
      return AxisTracks(starts, ends)
    }
  }
}
