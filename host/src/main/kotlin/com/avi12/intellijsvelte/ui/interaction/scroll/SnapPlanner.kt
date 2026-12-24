package com.avi12.intellijsvelte.ui.interaction.scroll

import com.avi12.intellijsvelte.ui.style.SnapEdge
import kotlin.math.abs

// Near enough to snap when the axis is not mandatory: a third of the pane, as browsers have it
private const val PROXIMITY_SHARE = 3

/** One axis of a scroll pane: how much shows, how far it scrolls, and the room elements stay out of at each edge. */
internal data class SnapPort(
  val extent: Int,
  val maximum: Int,
  val before: Int = 0,
  val after: Int = 0
) {
  /** Where to scroll so that [span] rests at its edge of the port. */
  fun positionOf(span: SnapSpan): Int {
    val wanted =
      when (span.edge) {
        SnapEdge.START -> span.start - before
        SnapEdge.END -> span.end - (extent - after)
        SnapEdge.CENTER -> (span.start + span.end) / 2 - (before + extent - after) / 2
      }
    return wanted.coerceIn(0, maximum.coerceAtLeast(0))
  }

  /** The least scrolling from [value] that shows all of [span], or its start when it is larger than the port. */
  fun nearest(
    value: Int,
    span: SnapSpan
  ): Int {
    val first = positionOf(span.copy(edge = SnapEdge.START))
    val last = positionOf(span.copy(edge = SnapEdge.END))
    val isLarger = span.end - span.start > extent - before - after
    if (isLarger) {
      val isShown = value in first..last
      return value.takeIf { isShown } ?: first
    }
    return value.coerceIn(minOf(first, last), maxOf(first, last))
  }
}

/** One axis of an element that can be scrolled to, with its margin, and the edge it rests at. */
internal data class SnapSpan(
  val start: Int,
  val end: Int,
  val edge: SnapEdge,
  val isStopping: Boolean = false
)

/** Where scrolling comes to rest, by the arithmetic of CSS scroll snapping. */
internal object SnapPlanner {
  /** Where a scroll from [from] that ended at [to] goes on to, or null when it stays. */
  fun rest(
    from: Int,
    to: Int,
    spans: List<SnapSpan>,
    port: SnapPort,
    isMandatory: Boolean
  ): Int? {
    val passed =
      spans
        .filter { it.isStopping }
        .map(port::positionOf)
        .filter { it != from && it in minOf(from, to)..maxOf(from, to) }
        .minByOrNull { abs(it - from) }
    val isStopped = passed != null
    if (isStopped) {
      return passed.takeIf { it != to }
    }
    // An element that fills the port is read freely: only its edges snap
    val isInsideOne = spans.any { it.start < to && it.end > to + port.extent }
    val nearest = spans.map(port::positionOf).minByOrNull { abs(it - to) }
    val isFree = nearest == null || nearest == to || isInsideOne
    if (isFree) {
      return null
    }
    val isNear = abs(nearest - to) <= port.extent / PROXIMITY_SHARE
    return nearest.takeIf { isMandatory || isNear }
  }
}
