package com.avi12.intellijsvelte.ui.style.motion.scroll

import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.length.Length
import com.avi12.intellijsvelte.ui.style.length.LengthBasis

private const val FULL = 100.0

/** A part of a view timeline, by how the element and the visible part of its scroller meet. */
internal enum class RangeName(
  val wireName: String
) {
  COVER("cover"),
  CONTAIN("contain"),
  ENTRY("entry"),
  EXIT("exit"),
  ENTRY_CROSSING("entry-crossing"),
  EXIT_CROSSING("exit-crossing"),
  SCROLL("scroll");

  companion object {
    fun of(name: String?): RangeName? = entries.firstOrNull { it.wireName == name }
  }
}

/** One end of a range: a place in a part of the timeline, or in all of it. */
internal data class RangePlace(
  val part: RangeName? = null,
  val at: Length? = null
) {
  companion object {
    /** Reads `{range, at}`; `normal` and anything else is the timeline's own end. */
    fun of(json: JsonValue): RangePlace? =
      (json as? JsonObject)?.let {
        RangePlace(
          RangeName.of(it.member("range").stringOrNull()),
          Length.of(it.member("at"))
        )
      }
  }
}

/** The part of a timeline something runs over. A null end is the timeline's own. */
internal data class ScrollRange(
  val start: RangePlace? = null,
  val end: RangePlace? = null
)

/** Where on a scroller an element is, in its pixels, from the start of what it scrolls. */
internal data class Subject(
  val start: Double,
  val length: Double
)

/**
 * A scroller on one axis: how far it is scrolled and can be, how much of it is visible, and for a view timeline the
 * element that passes by. All in pixels, a CSS one being [pixel] long.
 */
internal data class ScrollGeometry(
  val offset: Double,
  val furthest: Double,
  val port: Double,
  val pixel: Double = 1.0,
  val subject: Subject? = null,
  val inset: ViewInset = ViewInset()
) {
  /** This without how far it is scrolled, by which what depends on the rest alone is kept. */
  val still: ScrollGeometry
    get() = copy(offset = 0.0)

  /** How far the scroller is when [range] starts, and when it ends. */
  fun endsOf(range: ScrollRange): Pair<Double, Double> =
    placeOf(range.start ?: RangePlace(), isEnd = false) to placeOf(range.end ?: RangePlace(), isEnd = true)

  /** How far the scroller is at [place]; one that says no length is the start of its part, or its end. */
  fun placeOf(
    place: RangePlace,
    isEnd: Boolean
  ): Double {
    val (start, end) = partOf(place.part)
    val nearest = end.takeIf { isEnd } ?: start
    val length = place.at?.on(LengthBasis(whole = end - start, pixel = pixel)) ?: return nearest
    return start + length
  }

  /** How far the scroller is [percent] through a part. */
  fun placeOf(
    part: RangeName?,
    percent: Double
  ): Double {
    val (start, end) = partOf(part)
    return start + (end - start) * percent / FULL
  }

  /** How far through a range that starts at [start] and is [length] long the place [percent] through a part is. */
  fun percentOf(
    part: String?,
    percent: Double,
    start: Double,
    length: Double
  ): Double? {
    val isEmpty = length <= 0
    val place = placeOf(RangeName.of(part) ?: return null, percent)
    return ((place - start) / length * FULL).takeUnless { isEmpty }
  }

  private fun partOf(part: RangeName?): Pair<Double, Double> {
    val passing = subject
    val isWhole = passing == null || part == RangeName.SCROLL
    if (isWhole) {
      return 0.0 to furthest
    }
    val portStart = inset.start.inPixels()
    val portEnd = port - inset.end.inPixels()
    // When each edge of the element meets each edge of the visible part
    val startMeetsEnd = passing.start - portEnd
    val endMeetsEnd = passing.start + passing.length - portEnd
    val startMeetsStart = passing.start - portStart
    val endMeetsStart = passing.start + passing.length - portStart
    val containStart = minOf(endMeetsEnd, startMeetsStart)
    val containEnd = maxOf(endMeetsEnd, startMeetsStart)
    return when (part) {
      RangeName.CONTAIN -> containStart to containEnd
      RangeName.ENTRY -> startMeetsEnd to containStart
      RangeName.EXIT -> containEnd to endMeetsStart
      RangeName.ENTRY_CROSSING -> startMeetsEnd to endMeetsEnd
      RangeName.EXIT_CROSSING -> startMeetsStart to endMeetsStart
      else -> startMeetsEnd to endMeetsStart
    }
  }

  private fun Length?.inPixels(): Double = this?.on(LengthBasis(whole = port, pixel = pixel)) ?: 0.0
}
