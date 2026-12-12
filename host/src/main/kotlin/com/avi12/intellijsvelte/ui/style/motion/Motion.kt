package com.avi12.intellijsvelte.ui.style.motion

import com.avi12.intellijsvelte.ui.style.Style

/** What a node shows at one moment of its motion, and whether the motion is over. */
internal data class MotionSample(
  val style: Style,
  val isFinished: Boolean
)

/** The moving part of a style: its transitions from the style before and its animation, sampled at a time. */
internal object Motion {
  /**
   * [target] with every channel its `transition` covers still on its way from [from] ([transitionElapsed]
   * milliseconds after the change), then its `animation` over that ([animationElapsed] milliseconds after it began).
   */
  fun sample(
    target: Style,
    from: Style?,
    transitionElapsed: Double,
    animationElapsed: Double
  ): MotionSample {
    var style = target
    var isPending = false
    for (channel in Channel.entries) {
      val movement = movementOf(channel, from, target, transitionElapsed) ?: continue
      style = channel.write(style, movement)
      isPending = true
    }
    for (track in EffectTrack.entries) {
      val movement = movementOf(track, from, target, transitionElapsed) ?: continue
      style = movement.applyTo(style)
      isPending = true
    }
    val animation = target.animation ?: return MotionSample(style, !isPending)
    val sample = animation.sample(animationElapsed, style)
    return MotionSample(sample.style, !isPending && sample.isFinished)
  }

  // The pose of [track] on its way from [from], or null when it is not moving.
  private fun movementOf(
    track: EffectTrack,
    from: Style?,
    target: Style,
    elapsed: Double
  ): Pose? {
    val start = track.of(from ?: return null)
    val end = track.of(target)
    val transition = track.keys.firstNotNullOfOrNull(target.transitions::of) ?: return null
    val isMoving = start != end && !transition.isDoneAt(elapsed)
    return start.blend(end, transition.progressAt(elapsed)).takeIf { isMoving }
  }

  // Where [channel] is [elapsed] milliseconds into its transition from [from], or null when it is not moving.
  private fun movementOf(
    channel: Channel,
    from: Style?,
    target: Style,
    elapsed: Double
  ): Int? {
    val start = channel.read(from ?: return null) ?: return null
    val end = channel.read(target) ?: return null
    val transition = target.transitions.of(channel.key) ?: return null
    val isMoving = start != end && !transition.isDoneAt(elapsed)
    return channel.blend(start, end, transition.progressAt(elapsed)).takeIf { isMoving }
  }
}
