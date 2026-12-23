package com.avi12.intellijsvelte.ui.layout.grid.tracks

private const val ROUNDING = 0.001

/** Shares the room the other tracks leave between the `fr` ones. */
internal class FlexibleTracks(
  private val sizing: TrackSizing
) {
  private val sizes = sizing.sizes
  private val flexible = sizing.open.filter(sizing::isFlexible)

  fun share(items: List<TrackItem>) {
    val unit = sizing.room.room?.let { unitThatFills(sizing.open, it) } ?: unitThatHolds(items)
    for (index in flexible) {
      sizes[index] = maxOf(sizes[index], unit * sizing.shareOf(index))
    }
  }

  // How long `1fr` is when no size is given: what the content of any flexible track asks for
  private fun unitThatHolds(items: List<TrackItem>): Double {
    val own = flexible.maxOfOrNull { sizes[it] / sizing.shareOf(it).coerceAtLeast(1.0) } ?: 0.0
    val across = items.filter { item -> sizing.spanned(item).any(sizing::isFlexible) }
    return maxOf(own, across.maxOfOrNull { unitThatFills(sizing.spanned(it), it.most) } ?: 0.0)
  }

  // How long `1fr` is for these tracks to fill `space`: a track whose content is longer than its share keeps it
  private fun unitThatFills(
    among: List<Int>,
    space: Double
  ): Double {
    var sharing = among.filter(sizing::isFlexible)
    var unit = unitFor(among, sharing, space)
    var kept = sharing.filter { sizes[it] <= unit * sizing.shareOf(it) + ROUNDING }
    var isUnsettled = kept.isNotEmpty() && kept.size < sharing.size
    while (isUnsettled) {
      sharing = kept
      unit = unitFor(among, sharing, space)
      kept = sharing.filter { sizes[it] <= unit * sizing.shareOf(it) + ROUNDING }
      isUnsettled = kept.isNotEmpty() && kept.size < sharing.size
    }
    return unit
  }

  private fun unitFor(
    among: List<Int>,
    sharing: List<Int>,
    space: Double
  ): Double {
    val left = space - sizing.gapsIn(among.size) - (among - sharing.toSet()).sumOf { sizes[it] }
    return (left / sharing.sumOf(sizing::shareOf).coerceAtLeast(1.0)).coerceAtLeast(0.0)
  }
}
