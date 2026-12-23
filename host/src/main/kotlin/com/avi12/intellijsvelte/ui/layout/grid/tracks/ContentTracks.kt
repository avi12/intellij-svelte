package com.avi12.intellijsvelte.ui.layout.grid.tracks

import com.avi12.intellijsvelte.ui.style.grid.Breadth
import com.avi12.intellijsvelte.ui.style.grid.Track

/** Makes the tracks sized by their content large enough for what is in them. */
internal class ContentTracks(
  private val sizing: TrackSizing
) {
  private val tracks = sizing.tracks

  /** Takes in [items] that span as many tracks as each other; [of] picks the tracks of each that may grow for it. */
  fun accommodate(
    items: List<TrackItem>,
    of: (TrackItem) -> List<Int>
  ) {
    val asks = items.map { it to of(it) }
    raise(asks, sizing.sizes, { it.smallest }) { sizing.fixed(it.least) == null }
    raise(asks, sizing.sizes, { it.least }) { it.least == Breadth.LeastContent || it.least == Breadth.MostContent }
    raise(asks, sizing.sizes, { it.most }) { it.least == Breadth.MostContent }
    for (index in sizing.open) {
      sizing.limits[index] = sizing.limits[index].coerceAtLeast(sizing.sizes[index])
    }
    raise(asks, sizing.limits, { it.least }, ::isGrowing)
    raise(asks, sizing.limits, { it.most }) { isGrowing(it) && sizing.kind(it.most) != Breadth.LeastContent }
    holdFitted()
  }

  private fun isGrowing(track: Track): Boolean = sizing.fixed(track.most) == null && track.share == null

  // `fit-content()` stops at its limit unless the content cannot be that small
  private fun holdFitted() {
    for (index in sizing.open) {
      val limit = (tracks[index].most as? Breadth.Fitted)?.limit?.on(sizing.room.basis) ?: continue
      sizing.limits[index] = minOf(sizing.limits[index], limit.coerceAtLeast(sizing.sizes[index]))
    }
  }

  // Raises the tracks `isAsked` says until each item has what it asks, sharing what is missing equally or by their `fr`
  private fun raise(
    asks: List<Pair<TrackItem, List<Int>>>,
    current: DoubleArray,
    wanted: (TrackItem) -> Double,
    isAsked: (Track) -> Boolean
  ) {
    val planned = current.copyOf()
    for ((item, open) in asks) {
      val asked = open.filter { isAsked(tracks[it]) }
      val spanned = sizing.spanned(item)
      val held = spanned.sumOf { index -> known(current, index) }
      val missing = (wanted(item) - held - sizing.gapsIn(spanned.size)).coerceAtLeast(0.0)
      val total = asked.sumOf(sizing::shareOf)
      for (index in asked) {
        val part = (sizing.shareOf(index) / total).takeIf { total > 0 } ?: (1.0 / asked.size)
        val next = known(current, index) + missing * part
        planned[index] = maxOf(next, planned[index].takeIf { it.isFinite() } ?: next)
      }
    }
    planned.copyInto(current)
  }

  // A track with no limit yet is as large as it is so far
  private fun known(
    current: DoubleArray,
    index: Int
  ): Double = current[index].takeIf { it.isFinite() } ?: sizing.sizes[index]
}
