package com.avi12.intellijsvelte.ui.layout.grid.tracks

import com.avi12.intellijsvelte.ui.style.grid.Breadth
import com.avi12.intellijsvelte.ui.style.grid.Track

/** The tracks of one axis while they are sized: how large each is so far and how large it may still grow. */
internal class TrackSizing(
  val tracks: List<Track>,
  val room: AxisRoom,
  private val closed: Set<Int>
) {
  val open = tracks.indices.filterNot { it in closed }
  val sizes = DoubleArray(tracks.size)
  val limits = DoubleArray(tracks.size)

  init {
    for (index in open) {
      sizes[index] = fixed(tracks[index].least) ?: 0.0
      limits[index] = (fixed(tracks[index].most) ?: Double.POSITIVE_INFINITY).coerceAtLeast(sizes[index])
    }
  }

  /** The length a stylesheet gives, or null for one its content or the room decides, a share of nothing known too. */
  fun fixed(breadth: Breadth): Double? = (breadth as? Breadth.Sized)?.length?.on(room.basis)?.coerceAtLeast(0.0)

  fun kind(breadth: Breadth): Breadth {
    val isUnknown = breadth is Breadth.Sized && fixed(breadth) == null
    return Breadth.Automatic.takeIf { isUnknown } ?: breadth
  }

  fun isFlexible(index: Int): Boolean = tracks[index].share != null

  fun shareOf(index: Int): Double = tracks[index].share ?: 0.0

  fun spanned(item: TrackItem): List<Int> =
    (item.tracks.first until item.tracks.end).filter { it in tracks.indices && it !in closed }

  fun gapsIn(count: Int): Double = room.gap * (count - 1).coerceAtLeast(0)

  /** What the tracks leave of the room, or null when there is no size to fill. */
  fun spare(): Double? = room.room?.let { it - sizes.sum() - gapsIn(open.size) }

  /** A track nothing says how far it may grow stays as it is. */
  fun closeLimits() {
    for (index in tracks.indices) {
      limits[index] = limits[index].takeIf { it.isFinite() } ?: sizes[index]
    }
  }

  fun fillLimits() {
    limits.copyInto(sizes)
  }
}
