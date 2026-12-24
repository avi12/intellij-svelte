package com.avi12.intellijsvelte.ui.style.motion.animation

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.motion.Members
import com.avi12.intellijsvelte.ui.style.motion.PartKey
import com.avi12.intellijsvelte.ui.style.motion.blend.Composition
import com.avi12.intellijsvelte.ui.style.motion.blend.Movement
import com.avi12.intellijsvelte.ui.style.motion.blend.Resting
import com.avi12.intellijsvelte.ui.style.motion.timing.Easing
import com.avi12.intellijsvelte.ui.style.motion.timing.Moment

private const val FULL = 100.0

/** One step of a `@keyframes` rule: its offset (0 to 100) in the whole run, or in the part of a timeline [range] names. */
internal data class Keyframe(
  val range: String?,
  val offset: Double,
  val values: JsonObject
)

/** Where a value is on its way to the next step, when it does not go straight: [share] of the way, and the value there. */
internal data class PathPoint(
  val share: Double,
  val value: JsonValue
)

/** What a step says of one style key. */
internal data class KeyframePoint(
  val offset: Double,
  val value: JsonValue,
  val easing: Easing? = null,
  val composition: Composition? = null,
  val path: List<PathPoint> = emptyList(),
  val isOklab: Boolean = false
)

/** How an animation fills what its keyframes leave open. */
internal data class KeyframeDefaults(
  val easing: Easing,
  val composition: Composition,
  val resting: Resting
)

/** One style key through all the steps that say something of it, in order. */
internal data class KeyframeTrack(
  val key: String,
  val points: List<KeyframePoint>
) {
  /** The value of the key at [moment], [base] being what the element has without the animation. */
  fun valueAt(
    moment: Moment,
    base: JsonValue,
    defaults: KeyframeDefaults
  ): JsonValue {
    val percent = moment.share * FULL
    val start = points.lastOrNull { it.offset <= percent } ?: KeyframePoint(0.0, JsonNull)
    val end =
      points.firstOrNull { it.offset > percent } ?: points.last().takeIf { it.offset >= FULL }
        ?: KeyframePoint(FULL, JsonNull)

    fun valueOf(point: KeyframePoint): JsonValue {
      val isImplicit = point !in points
      return if (isImplicit) {
        base
      } else {
        (point.composition ?: defaults.composition).compose(PartKey.split(key).second, base, point.value)
      }
    }
    val from = valueOf(start)
    val to = valueOf(end)
    val span = end.offset - start.offset
    val isThere = span <= 0
    if (isThere) {
      return to
    }
    val share = (start.easing ?: defaults.easing).progress((percent - start.offset) / span, moment.isBefore)
    return along(start, from, to, share, defaults.resting)
  }

  private fun along(
    start: KeyframePoint,
    from: JsonValue,
    to: JsonValue,
    share: Double,
    resting: Resting
  ): JsonValue {
    val stops = listOf(PathPoint(0.0, from)) + start.path + PathPoint(1.0, to)
    val isBeforeStart = share < 0
    val nearest = 1.takeIf { isBeforeStart } ?: stops.lastIndex
    val next = stops.indexOfFirst { it.share > share }.takeIf { it > 0 } ?: nearest
    val (before, after) = stops[next - 1] to stops[next]
    val span = after.share - before.share
    val isThere = span <= 0
    if (isThere) {
      return after.value
    }
    return Movement(key, before.value, after.value, start.isOklab, resting).value((share - before.share) / span)
  }
}

/** The steps of a `@keyframes` rule. */
internal data class Keyframes(
  val steps: List<Keyframe>
) {
  /** The steps by style key; [placeOf] gives the offset in the whole run of a step in a part of a timeline. */
  fun tracks(placeOf: (Keyframe) -> Double? = { it.offset.takeIf { _ -> it.range == null } }): List<KeyframeTrack> {
    val placed = steps.mapNotNull { step -> placeOf(step)?.let { it to step.values } }.sortedBy { it.first }
    val keys = placed.flatMap { it.second.members.keys }.distinct().filterNot(::isOfStep)
    return keys.map { key -> KeyframeTrack(key, placed.mapNotNull { (offset, step) -> pointOf(key, offset, step) }) }
  }

  private fun pointOf(
    key: String,
    offset: Double,
    step: JsonObject
  ): KeyframePoint? {
    val value = step.members[key] ?: return null
    val path = pathOf(key, step.member(StyleKey.PATHS))
    return KeyframePoint(
      offset,
      value,
      easing = Easing.of(step.member(StyleKey.ANIMATION_EASING).stringsOrEmpty()),
      composition = Composition.of(step.member(StyleKey.ANIMATION_COMPOSITION).stringOrNull()),
      path = path,
      isOklab = key in step.member(StyleKey.OKLAB_COLORS).stringsOrEmpty()
    )
  }

  // What reads a moving custom property in a part comes with the whole of `parts`
  private fun pathOf(
    key: String,
    paths: JsonValue
  ): List<PathPoint> {
    val own = paths.member(key).itemsOrEmpty().mapNotNull(::pathPointOf)
    val isOfPart = PartKey.split(key).first != null
    val shared = paths.member(StyleKey.PARTS).itemsOrEmpty().takeIf { isOfPart }
    return own +
      shared.orEmpty().mapNotNull(::pathPointOf).map {
        it.copy(value = Members.of(JsonObject(mapOf(StyleKey.PARTS to it.value)))[key])
      }
  }

  private fun pathPointOf(point: JsonValue): PathPoint? {
    val (share, value) = (point as? JsonArray)?.items?.takeIf { it.size == 2 } ?: return null
    return PathPoint(share.doubleOrNull() ?: return null, value)
  }

  private fun isOfStep(key: String): Boolean = key == StyleKey.PATHS || Members.isOfMotion(key)

  companion object {
    fun of(json: JsonValue): Keyframes? {
      val steps = (json as? JsonObject)?.members.orEmpty().mapNotNull { (place, values) -> stepOf(place, values) }
      return Keyframes(steps).takeIf { steps.isNotEmpty() }
    }

    private fun stepOf(
      place: String,
      values: JsonValue
    ): Keyframe? {
      val offset = place.substringAfterLast(' ').toDoubleOrNull() ?: return null
      val range = place.substringBeforeLast(' ', "").ifEmpty { null }
      return Keyframe(range, offset, JsonObject(Members.of(values).toMap()))
    }
  }
}
