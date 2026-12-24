package com.avi12.intellijsvelte.ui.style.motion.blend

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.motion.Members
import com.avi12.intellijsvelte.ui.style.motion.PartKey

/** Where a value is on its way when it does not go straight: [share] of the way, and the value there. */
internal data class PathPoint(
  val share: Double,
  val value: JsonValue
)

/**
 * A [movement] with the points it goes through. A custom property that moves takes a value along that way: a hue from
 * red to green goes by yellow.
 */
internal data class Route(
  val movement: Movement,
  private val path: List<PathPoint> = emptyList()
) {
  /** Whether something lies between the two ends. */
  val isSmooth: Boolean
    get() = path.isNotEmpty() || movement.isSmooth

  /** The value [share] of the way (0 to 1; a curve may overshoot). */
  fun value(share: Double): JsonValue {
    if (path.isEmpty()) {
      return movement.value(share)
    }
    val stops = listOf(PathPoint(0.0, movement.from)) + path + PathPoint(1.0, movement.to)
    val isBeforeStart = share < 0
    val nearest = 1.takeIf { isBeforeStart } ?: stops.lastIndex
    val next = stops.indexOfFirst { it.share > share }.takeIf { it > 0 } ?: nearest
    val (before, after) = stops[next - 1] to stops[next]
    val span = after.share - before.share
    val isThere = span <= 0
    if (isThere) {
      return after.value
    }
    return movement.copy(from = before.value, to = after.value).value((share - before.share) / span)
  }

  companion object {
    /** The points of [key] in what the style engine wrote for each key: `{key: [[share, value], ...]}`. */
    fun pathOf(
      key: String,
      paths: JsonValue
    ): List<PathPoint> {
      val own = paths.member(key).itemsOrEmpty().mapNotNull(::pointOf)
      // What reads a moving custom property in a part comes with the whole of `parts`
      val isOfPart = PartKey.split(key).first != null
      val shared = paths.member(StyleKey.PARTS).itemsOrEmpty().takeIf { isOfPart }
      return own +
        shared.orEmpty().mapNotNull(::pointOf).map {
          it.copy(value = Members.of(JsonObject(mapOf(StyleKey.PARTS to it.value)))[key])
        }
    }

    private fun pointOf(point: JsonValue): PathPoint? {
      val (share, value) = (point as? JsonArray)?.items?.takeIf { it.size == 2 } ?: return null
      return PathPoint(share.doubleOrNull() ?: return null, value)
    }
  }
}
