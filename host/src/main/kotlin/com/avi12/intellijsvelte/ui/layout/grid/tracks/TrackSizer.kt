package com.avi12.intellijsvelte.ui.layout.grid.tracks

import com.avi12.intellijsvelte.ui.layout.grid.cells.TrackSpan
import com.avi12.intellijsvelte.ui.style.grid.Breadth
import com.avi12.intellijsvelte.ui.style.grid.Track

private const val ROUNDING = 0.001

/** What one child asks of the tracks it is in along one axis, its margins included. */
internal data class TrackItem(
  val tracks: TrackSpan,
  /** What an `auto` track never goes below for it. */
  val smallest: Double,
  /** `min-content`. */
  val least: Double,
  /** `max-content`. */
  val most: Double
)

/**
 * How large each track of one axis is: the track sizing of CSS Grid Layout. The tracks take what their children need,
 * grow towards what they want, `fr` ones share what is left, and `auto` ones stretch over the rest.
 */
internal class TrackSizer(
  tracks: List<Track>,
  room: AxisRoom,
  /** Tracks of an `auto-fit` that nothing is in: they and their gap take no room. */
  closed: Set<Int> = emptySet()
) {
  private val sizing = TrackSizing(tracks, room, closed)

  fun sizes(
    items: List<TrackItem>,
    isStretched: Boolean
  ): List<Double> {
    val content = ContentTracks(sizing)
    val (flexible, rigid) = items.partition { item -> sizing.spanned(item).any(sizing::isFlexible) }
    rigid
      .groupBy { it.tracks.count }
      .toSortedMap()
      .values
      .forEach { content.accommodate(it, sizing::spanned) }
    content.accommodate(flexible) { item -> sizing.spanned(item).filter(sizing::isFlexible) }
    sizing.closeLimits()
    grow()
    FlexibleTracks(sizing).share(items)
    if (isStretched) {
      stretch()
    }
    return sizing.sizes.toList()
  }

  // Towards what each track wants, all alike until one has it
  private fun grow() {
    val sizes = sizing.sizes
    val limits = sizing.limits
    var left = sizing.spare() ?: return sizing.fillLimits()
    var growing = sizing.open.filter { limits[it] - sizes[it] > ROUNDING && left > ROUNDING }
    while (growing.isNotEmpty()) {
      val step = minOf(left / growing.size, growing.minOf { limits[it] - sizes[it] })
      growing.forEach { sizes[it] += step }
      left -= step * growing.size
      growing = growing.filter { limits[it] - sizes[it] > ROUNDING && left > ROUNDING }
    }
  }

  private fun stretch() {
    val automatic = sizing.open.filter { sizing.kind(sizing.tracks[it].most) == Breadth.Automatic }
    val left = sizing.spare() ?: return
    val hasRoom = left > 0 && automatic.isNotEmpty()
    if (hasRoom) {
      automatic.forEach { sizing.sizes[it] += left / automatic.size }
    }
  }
}
