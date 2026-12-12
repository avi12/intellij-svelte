package com.avi12.intellijsvelte.ui.style.motion

import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.StyleKey
import kotlin.math.floor
import kotlin.math.roundToInt

private const val FULL = 100.0
private const val INFINITE = "infinite"

/** A CSS animation: the keyframes of its rule and how the host runs through them. */
internal data class Animation(
  val durationMillis: Double,
  val delayMillis: Double,
  val easing: Easing,
  val iterations: Double,
  val direction: PlayDirection,
  val fill: FillMode,
  val frames: List<Keyframe>
) {
  /**
   * What [base] looks like [elapsed] milliseconds after the animation started: the keyframes' values over it, the
   * first one held through the delay and the last one after the end when the fill mode says so.
   */
  fun sample(
    elapsed: Double,
    base: Style
  ): AnimationSample {
    val time = elapsed - delayMillis
    val isDelayed = time < 0
    if (isDelayed) {
      val held = at(runShare(0, 0.0), base).takeIf { fill.shouldHoldStart } ?: base
      return AnimationSample(held, false)
    }
    val position = time / durationMillis
    val isFinished = position >= iterations
    if (isFinished) {
      val held = at(finalShare(), base).takeIf { fill.shouldHoldEnd } ?: base
      return AnimationSample(held, true)
    }
    val run = floor(position)
    return AnimationSample(at(runShare(run.toLong(), position - run), base), false)
  }

  // The run that ends the animation: the last whole one, or the part of the next one that is left.
  private fun finalShare(): Double {
    val whole = floor(iterations)
    val rest = iterations - whole
    val isWhole = rest == 0.0
    return when {
      isWhole -> runShare(whole.toLong() - 1, 1.0)
      else -> runShare(whole.toLong(), rest)
    }
  }

  // How far through the keyframes (0 to 1) the [share] of run number [run] is, the direction applied.
  private fun runShare(
    run: Long,
    share: Double
  ): Double {
    val isOdd = run % 2 == 1L
    val isReversed =
      when (direction) {
        PlayDirection.NORMAL -> false
        PlayDirection.REVERSE -> true
        PlayDirection.ALTERNATE -> isOdd
        PlayDirection.ALTERNATE_REVERSE -> !isOdd
      }
    return (1 - share).takeIf { isReversed } ?: share
  }

  private fun at(
    share: Double,
    base: Style
  ): Style {
    val percent = share * FULL
    val moved =
      frames
        .flatMap { it.values.keys }
        .distinct()
        .fold(base) { style, channel ->
          val value = valueAt(channel, percent, channel.read(base))
          value?.let { channel.write(style, it) } ?: style
        }
    return frames
      .flatMap { it.poses.keys }
      .distinct()
      .fold(moved) { style, track -> poseAt(track, percent, track.of(base)).applyTo(style) }
  }

  // The pose of [track] at [percent], the base pose standing for a missing first or last keyframe.
  private fun poseAt(
    track: EffectTrack,
    percent: Double,
    base: Pose
  ): Pose {
    val points = frames.mapNotNull { frame -> frame.poses[track]?.let { frame.offset to it } }.toMutableList()
    if (points.none { it.first == 0.0 }) {
      points.add(0, 0.0 to base)
    }
    if (points.none { it.first == FULL }) {
      points.add(FULL to base)
    }
    val before = points.last { it.first <= percent }
    val after = points.first { it.first >= percent }
    val span = after.first - before.first
    val isInstant = span <= 0.0
    if (isInstant) {
      return after.second
    }
    return before.second.blend(after.second, easing.progress((percent - before.first) / span))
  }

  // The value of [channel] at [percent]: between the keyframes that set it, the base value standing for a missing
  // first or last one (a channel with no base value holds the nearest keyframe).
  private fun valueAt(
    channel: Channel,
    percent: Double,
    base: Int?
  ): Int? {
    val points = frames.mapNotNull { frame -> frame.values[channel]?.let { frame.offset to it } }.toMutableList()
    val shouldAddStart = base != null && points.none { it.first == 0.0 }
    if (shouldAddStart) {
      points.add(0, 0.0 to base)
    }
    val shouldAddEnd = base != null && points.none { it.first == FULL }
    if (shouldAddEnd) {
      points.add(FULL to base)
    }
    val before = points.lastOrNull { it.first <= percent } ?: return points.firstOrNull()?.second
    val after = points.firstOrNull { it.first >= percent } ?: return before.second
    val span = after.first - before.first
    val isInstant = span <= 0.0
    if (isInstant) {
      return after.second
    }
    val share = easing.progress((percent - before.first) / span)
    return channel.blend(before.second, after.second, share)
  }

  companion object {
    /** Reads the `animation*` keys and the `keyframes` the cascade resolved, or null when nothing would move. */
    fun parse(json: JsonValue): Animation? {
      val duration = json.member(StyleKey.ANIMATION_DURATION).doubleOrNull()?.takeIf { it > 0 } ?: return null
      val easing =
        Easing.of(
          json.member(StyleKey.ANIMATION_EASING).itemsOrEmpty().mapNotNull {
            it.stringOrNull()?.toDoubleOrNull()
          }
        )
      val frames = framesOf(json.member(StyleKey.KEYFRAMES)).takeIf { it.isNotEmpty() } ?: return null
      val count = json.member(StyleKey.ANIMATION_ITERATIONS).stringOrNull()
      return Animation(
        durationMillis = duration,
        delayMillis = json.member(StyleKey.ANIMATION_DELAY).doubleOrNull() ?: 0.0,
        easing = easing ?: return null,
        iterations = Double.POSITIVE_INFINITY.takeIf { count == INFINITE } ?: count?.toDoubleOrNull() ?: 1.0,
        direction =
          PlayDirection.entries.firstOrNull { it.wireName == json.member(StyleKey.ANIMATION_DIRECTION).stringOrNull() }
            ?: PlayDirection.NORMAL,
        fill =
          FillMode.entries.firstOrNull { it.wireName == json.member(StyleKey.ANIMATION_FILL).stringOrNull() }
            ?: FillMode.NONE,
        frames = frames
      )
    }

    private fun framesOf(json: JsonValue): List<Keyframe> {
      val steps = (json as? JsonObject)?.members ?: return emptyList()
      return steps
        .mapNotNull { (offset, step) ->
          val at = offset.toDoubleOrNull() ?: return@mapNotNull null
          val values = valuesOf(step)
          val poses = EffectTrack.posesOf(step)
          val isEmpty = values.isEmpty() && poses.isEmpty()
          Keyframe(at, values, poses).takeUnless { isEmpty }
        }.sortedBy { it.offset }
    }

    private fun valuesOf(step: JsonValue): Map<Channel, Int> {
      val members = (step as? JsonObject)?.members ?: return emptyMap()
      return members
        .mapNotNull { (key, value) ->
          val channel = Channel.of(key) ?: return@mapNotNull null
          val number =
            when (channel.kind) {
              ChannelKind.LENGTH -> value.intOrNull()
              ChannelKind.COLOR -> Style.parseColor(value.stringOrNull())
              ChannelKind.SHARE -> value.doubleOrNull()?.let { (it * SHARE_STEPS).roundToInt() }
            }
          number?.let { channel to it }
        }.toMap()
    }
  }
}
