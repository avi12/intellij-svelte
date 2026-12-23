package com.avi12.intellijsvelte.ui.layout.grid.tracks

import com.avi12.intellijsvelte.ui.layout.grid.cells.NamedAreas
import com.avi12.intellijsvelte.ui.layout.grid.subgrid.InheritedAxis
import com.avi12.intellijsvelte.ui.style.grid.Breadth
import com.avi12.intellijsvelte.ui.style.grid.Track
import com.avi12.intellijsvelte.ui.style.grid.TrackEntry
import com.avi12.intellijsvelte.ui.style.grid.TrackList
import com.avi12.intellijsvelte.ui.style.length.LengthBasis
import kotlin.math.floor

/** What is known of an axis before its children are placed: the gap, and the room when there is a size to fill. */
internal data class AxisRoom(
  val gap: Double = 0.0,
  /** How long the grid is, or null while it asks how long it wants to be. */
  val room: Double? = null,
  /** How long one CSS pixel is. */
  val pixel: Double = 1.0
) {
  val basis = LengthBasis(room, pixel)
}

/**
 * The tracks a stylesheet names on one axis: `repeat(auto-fill, ...)` as often as it fits, each line by its names, and
 * the tracks the grid adds before and after them.
 */
internal class ExplicitAxis(
  /** The tracks `grid-template-columns` (or `-rows`) lists. */
  val listed: List<Track>,
  /** Every line a name was given to, from 0 for the first. */
  val names: Map<String, List<Int>>,
  /** How many tracks there are with those the named areas need. */
  val count: Int,
  /** The tracks of an `auto-fit`, which close when nothing is in them. */
  val closing: Set<Int>,
  private val added: List<Track>
) {
  /** The track at [index], which may lie before the first or past the last one listed. */
  fun track(index: Int): Track =
    listed.getOrNull(index) ?: added[(index - listed.size.takeIf { index > 0 }.orNone()).mod(added.size)]

  private fun Int?.orNone() = this ?: 0

  companion object {
    /** The tracks a subgrid takes from its parent: the parent's names on their lines, and its own. */
    fun inherited(
      axis: InheritedAxis,
      list: TrackList,
      areas: NamedAreas.Axis
    ): ExplicitAxis {
      val names = HashMap(axis.names.mapValues { it.value.toMutableList() })
      val own = list.entries.filterIsInstance<TrackEntry.Names>().take(axis.count + 1)
      own.forEachIndexed { line, entry -> entry.names.forEach { names.getOrPut(it, ::mutableListOf) += line } }
      for ((name, line) in areas.lines.filter { it.second <= axis.count }) {
        names.getOrPut(name, ::mutableListOf) += line
      }
      return ExplicitAxis(
        List(axis.count) { Track() },
        names.mapValues { (_, lines) -> lines.distinct().sorted() },
        axis.count,
        emptySet(),
        listOf(Track())
      )
    }

    fun of(
      list: TrackList,
      added: List<Track>,
      areas: NamedAreas.Axis,
      room: AxisRoom
    ): ExplicitAxis {
      val tracks = mutableListOf<Track>()
      val names = HashMap<String, MutableList<Int>>()
      val closing = mutableSetOf<Int>()

      fun add(entry: TrackEntry) {
        when (entry) {
          is TrackEntry.One -> {
            tracks += entry.track
          }

          is TrackEntry.Names -> {
            entry.names.forEach { names.getOrPut(it, ::mutableListOf) += tracks.size }
          }

          is TrackEntry.Repeated -> {
            val first = tracks.size
            repeat(timesThatFit(list.entries, entry, room)) { entry.entries.forEach(::add) }
            if (entry.isFitted) {
              closing += first until tracks.size
            }
          }
        }
      }
      list.entries.forEach(::add)
      for ((name, line) in areas.lines) {
        names.getOrPut(name, ::mutableListOf) += line
      }
      return ExplicitAxis(
        tracks,
        names.mapValues { (_, lines) -> lines.distinct().sorted() },
        maxOf(tracks.size, areas.count),
        closing,
        added
      )
    }

    // As many times as the room holds without spilling, and once at least
    private fun timesThatFit(
      entries: List<TrackEntry>,
      repeated: TrackEntry.Repeated,
      room: AxisRoom
    ): Int {
      val space = room.room ?: return 1

      fun sizes(from: List<TrackEntry>) =
        from.filterIsInstance<TrackEntry.One>().map { fixedSize(it.track, room.basis) }
      val others = sizes(entries)
      val own = sizes(repeated.entries)
      val left = space - others.sum() - room.gap * (others.size - 1)
      val each = own.sum() + room.gap * own.size
      val isEndless = each <= 0
      if (isEndless) {
        return 1
      }
      return floor((left + ROUNDING) / each).toInt().coerceIn(1, MOST_TRACKS / own.size.coerceAtLeast(1))
    }

    private fun fixedSize(
      track: Track,
      basis: LengthBasis
    ): Double {
      val least = (track.least as? Breadth.Sized)?.length?.on(basis)
      val most = (track.most as? Breadth.Sized)?.length?.on(basis)
      return maxOf(most ?: least ?: 0.0, least ?: 0.0)
    }

    private const val ROUNDING = 0.01
    private const val MOST_TRACKS = 10_000
  }
}
